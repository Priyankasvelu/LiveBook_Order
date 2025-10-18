#!/usr/bin/env python3
"""
WebSocket + REST bootstrap order-book snapshot server.

- Boots from REST snapshot (Binance.US by default; falls back / rotates)
- Applies WS depth diffs in order (@100ms)
- Emits newline-terminated JSON snapshots to all TCP clients
  {
    "ts": "...Z",
    "best_bid": 110320.03,
    "best_ask": 110675.40,
    "spread": 355.37,
    "bid_depth": 0.7025,
    "ask_depth": 5.98989,
    "bids": [[px, qty], ... topK],
    "asks": [[px, qty], ... topK]
  }
"""

import argparse
import asyncio
import json
import os
import random
import time
from collections import deque
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Dict, List, Tuple

import httpx            # pip install httpx
import websockets       # pip install websockets

BINANCE_INT = {
    "rest": "https://api.binance.com/api/v3/depth",
    "ws":   "wss://stream.binance.com:9443/ws",
}
BINANCE_US = {
    "rest": "https://api.binance.us/api/v3/depth",
    "ws":   "wss://stream.binance.us:9443/ws",
}

def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")

@dataclass
class OrderBook:
    """Top-K order book maintained in memory."""
    levels: int
    bids: Dict[float, float] = field(default_factory=dict)  # price -> qty
    asks: Dict[float, float] = field(default_factory=dict)

    def apply_snapshot(self, bids: List[List[str]], asks: List[List[str]]):
        self.bids.clear()
        self.asks.clear()
        for p, q in bids:
            qf = float(q)
            if qf > 0:
                self.bids[float(p)] = qf
        for p, q in asks:
            qf = float(q)
            if qf > 0:
                self.asks[float(p)] = qf
        self._trim()

    def apply_diff(self, bids: List[List[str]], asks: List[List[str]]):
        # bids
        for p, q in bids:
            px = float(p); qty = float(q)
            if qty == 0:
                self.bids.pop(px, None)
            else:
                self.bids[px] = qty
        # asks
        for p, q in asks:
            px = float(p); qty = float(q)
            if qty == 0:
                self.asks.pop(px, None)
            else:
                self.asks[px] = qty
        self._trim()

    def _trim(self):
        # keep only top N on each side
        if len(self.bids) > self.levels:
            for px in sorted(self.bids.keys(), reverse=True)[self.levels:]:
                self.bids.pop(px, None)
        if len(self.asks) > self.levels:
            for px in sorted(self.asks.keys())[:max(0, len(self.asks)-self.levels)]:
                pass  # noop; we want the *lowest* prices; use slice to compute cutoff
        # Rebuild asks as lowest N quickly:
        if len(self.asks) > self.levels:
            keep = set(sorted(self.asks.keys())[:self.levels])
            self.asks = {px: self.asks[px] for px in keep}

    def best_bid(self):
        return max(self.bids.keys()) if self.bids else None

    def best_ask(self):
        return min(self.asks.keys()) if self.asks else None

    def sum_qty(self, side: str) -> float:
        book = self.bids if side == "bid" else self.asks
        return round(sum(book.values()), 8)

    def topk(self) -> Tuple[List[List[float]], List[List[float]]]:
        bids = [[px, self.bids[px]] for px in sorted(self.bids.keys(), reverse=True)[:self.levels]]
        asks = [[px, self.asks[px]] for px in sorted(self.asks.keys())[:self.levels]]
        return bids, asks

class Bridge:
    def __init__(self, host: str, port: int, symbol: str, levels: int, emit_ms: int):
        self.host = host
        self.port = port
        self.symbol = symbol.upper()
        self.levels = levels
        self.emit_ms = emit_ms

        self.clients: set[asyncio.StreamWriter] = set()
        self.book = OrderBook(levels=levels)
        self.last_snapshot: dict | None = None

        # exchange rotation (try INT first; if 451/use issues, US works)
        self.exchanges = deque([BINANCE_INT, BINANCE_US])

    async def run(self):
        server = await asyncio.start_server(self.handle_client, self.host, self.port)
        print(f"[bridge] serving on {self.host}:{self.port}")
        # background tasks
        asyncio.create_task(self.ws_loop())
        asyncio.create_task(self.broadcast_loop())

        async with server:
            await server.serve_forever()

    async def handle_client(self, reader: asyncio.StreamReader, writer: asyncio.StreamWriter):
        addr = writer.get_extra_info("peername")
        self.clients.add(writer)
        print(f"[tcp] client connected {addr}, total={len(self.clients)}")
        try:
            # Keep the connection open; we only send from broadcast_loop
            while not reader.at_eof():
                await asyncio.sleep(10)
        finally:
            try:
                writer.close()
                await writer.wait_closed()
            except Exception:
                pass
            self.clients.discard(writer)
            print(f"[tcp] client disconnected {addr}, total={len(self.clients)}")

    async def ws_loop(self):
        """Connects, boots with REST, applies diffs, rotates endpoint on errors."""
        backoff = 1
        while True:
            ex = self.exchanges[0]
            try:
                print(f"[ws] attempting connection with {ex['rest'].split('/')[2]}")
                await self._sync_from_rest(ex)
                await self._stream_diffs(ex)
                backoff = 1  # reset if stream exits cleanly
            except httpx.HTTPError as e:
                print(f"[ws] HTTP error with {ex['rest']}: {e!r}")
            except websockets.WebSocketException as e:
                print(f"[ws] WebSocket error with {ex['ws']}: {e!r}")
            except json.JSONDecodeError as e:
                print(f"[ws] JSON decode error: {e!r}")
            except Exception as e:
                print(f"[ws] unexpected error: {e!r}")
            
            print(f"[ws] rotating to next exchange endpoint (current: {ex['rest'].split('/')[2]})")
            self.exchanges.rotate(-1)
            sleep_for = min(30, backoff)
            print(f"[ws] backing off for {sleep_for:.1f}s before retry")
            await asyncio.sleep(sleep_for + random.random())
            backoff = min(30, backoff * 2)

    async def _sync_from_rest(self, ex: dict):
        """Bootstrap from REST top depth."""
        params = {"symbol": self.symbol, "limit": self.levels}
        url = ex["rest"]
        async with httpx.AsyncClient(timeout=10.0, http2=True) as client:
            r = await client.get(url, params=params)
            if r.status_code == 451:
                raise RuntimeError("451 restricted from this REST endpoint")
            r.raise_for_status()
            data = r.json()
        self.book.apply_snapshot(data["bids"], data["asks"])
        print(f"[rest] snapshot applied from {url} ({len(self.book.bids)} bids / {len(self.book.asks)} asks)")

    async def _stream_diffs(self, ex: dict):
        """Listen to @depth diffs and update book."""
        pair_lower = self.symbol.lower()
        ws_url = f'{ex["ws"]}/{pair_lower}@depth{self.levels}@100ms'
        print(f"[ws] connecting → {ws_url}")
        async for ws in websockets.connect(ws_url, ping_interval=20, close_timeout=5):
            try:
                async for msg in ws:
                    evt = json.loads(msg)
                    # Expect {"e":"depthUpdate","b":[[p,q],...],"a":[[p,q],...]}
                    bids = evt.get("b") or evt.get("bids") or []
                    asks = evt.get("a") or evt.get("asks") or []
                    self.book.apply_diff(bids, asks)
                    # Snapshot ready; save for broadcast loop
                    bb, ba = self.book.best_bid(), self.book.best_ask()
                    if bb is None or ba is None:
                        continue
                    bids_k, asks_k = self.book.topk()
                    snap = {
                        "ts": now_iso(),
                        "best_bid": float(f"{bb:.2f}"),
                        "best_ask": float(f"{ba:.2f}"),
                        "spread": float(f"{(ba - bb):.2f}"),
                        "bid_depth": round(self.book.sum_qty("bid"), 8),
                        "ask_depth": round(self.book.sum_qty("ask"), 8),
                        "bids": bids_k,
                        "asks": asks_k,
                    }
                    self.last_snapshot = snap
            except websockets.ConnectionClosed as e:
                print(f"[ws] closed: {e.code} {e.reason or ''}")
                break
            except Exception as e:
                print(f"[ws] stream error: {e!r}")
                break

    async def broadcast_loop(self):
        """Send last snapshot to all clients at most every emit_ms."""
        period = max(50, self.emit_ms) / 1000.0
        while True:
            await asyncio.sleep(period)
            if not self.clients or not self.last_snapshot:
                continue
            line = (json.dumps(self.last_snapshot) + "\n").encode("utf-8")
            dead = []
            for w in list(self.clients):
                try:
                    w.write(line)
                    await w.drain()
                except Exception:
                    dead.append(w)
            for w in dead:
                try:
                    w.close(); await w.wait_closed()
                except Exception:
                    pass
                self.clients.discard(w)

def parse_args():
    p = argparse.ArgumentParser(description="WS+REST snapshot server for Binance / Binance.US")
    p.add_argument("--symbol", default=os.environ.get("SYMBOL", "BTCUSDT"))
    p.add_argument("--host", default=os.environ.get("HOST", "0.0.0.0"))  # Default to all interfaces
    p.add_argument("--port", type=int, default=int(os.environ.get("PORT", "9996")))
    p.add_argument("--levels", type=int, default=int(os.environ.get("LEVELS", "20")), help="number of book levels to keep")
    p.add_argument("--emit-ms", type=int, default=int(os.environ.get("EMIT_MS", "200")), help="broadcast cadence (ms)")
    return p.parse_args()

if __name__ == "__main__":
    args = parse_args()
    try:
        print(f"Starting snapshot server on {args.host}:{args.port} for {args.symbol}")
        print(f"Configuration: levels={args.levels}, emit_ms={args.emit_ms}")
        asyncio.run(Bridge(args.host, args.port, args.symbol, args.levels, args.emit_ms).run())
    except KeyboardInterrupt:
        pass
    except Exception as e:
        print(f"Fatal error: {e!r}")
        raise
