import { loadQaStore, qaChangeListeners } from "@/lib/qa-store";
import type { PropertyQuestionItem } from "@/types/housing";

const QA_STREAM_MAX_MS = 55_000;
const QA_STREAM_POLL_MS = 2_500;
const QA_STREAM_HEARTBEAT_MS = 15_000;

/**
 * Server-sent events: pushes the full item list whenever its ETag changes. Writes on this
 * instance notify immediately; writes elsewhere (other instances, the Cursor session editing
 * the local file) are picked up by the store's short-TTL reload. The stream ends before the
 * function time limit and EventSource reconnects with Last-Event-ID = last ETag.
 */
export function streamQaItems(request: Request): Response {
  const encoder = new TextEncoder();
  let lastEtag = request.headers.get("last-event-id") ?? "";
  let cancelStream: () => void = () => {};
  const stream = new ReadableStream<Uint8Array>({
    cancel() {
      cancelStream();
    },
    start(controller) {
      let closed = false;
      let pollTimer: ReturnType<typeof setTimeout> | null = null;
      const send = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          close();
        }
      };
      const push = async () => {
        const items = await loadQaStore();
        const etag = computeQaEtag(items);
        if (etag === lastEtag) return;
        lastEtag = etag;
        send(`id: ${etag}\nevent: items\ndata: ${JSON.stringify({ items, etag })}\n\n`);
      };
      const onChange = () => {
        void push().catch(() => {});
      };
      const heartbeat = setInterval(() => send(": ping\n\n"), QA_STREAM_HEARTBEAT_MS);
      const close = () => {
        if (closed) return;
        closed = true;
        if (pollTimer) clearTimeout(pollTimer);
        clearInterval(heartbeat);
        clearTimeout(maxTimer);
        qaChangeListeners.delete(onChange);
        try {
          controller.close();
        } catch {
          // already closed
        }
      };
      cancelStream = close;
      const maxTimer = setTimeout(close, QA_STREAM_MAX_MS);
      const poll = async () => {
        if (closed) return;
        await push().catch(() => {});
        if (!closed) pollTimer = setTimeout(() => void poll(), QA_STREAM_POLL_MS);
      };
      qaChangeListeners.add(onChange);
      request.signal.addEventListener("abort", close);
      send("retry: 1500\n\n");
      void poll();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "private, no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

export function computeQaEtag(items: PropertyQuestionItem[]): string {
  let hash = 0x811c9dc5;
  for (const item of items) {
    const part = `${item.id}|${item.status}|${item.answerSource ?? ""}|${item.answeredAt ?? ""}|${item.answer?.length ?? 0}|${item.awaitingDetailedAnswer ? 1 : 0};`;
    for (let i = 0; i < part.length; i++) {
      hash ^= part.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
  }
  return `W/"qa-${items.length}-${(hash >>> 0).toString(36)}"`;
}
