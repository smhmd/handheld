import { media } from "./media.ts";

export interface RedditVideo {
  /** Whether the player's shadow root is closed. */
  isClosed?: boolean;
  /** Attributes of the video itself. */
  video?: string;
  /** In a frame, as videos from other sites are. */
  isFrame?: boolean;
}

/**
 * Posts built the way Reddit builds them, from what extensions that work there rely on: the post is
 * a custom element in an article, a link lies over all of it, and the player's video and controls
 * are each in a shadow root of their own.
 */
export function redditPage(
  { isClosed = false, video = "muted", isFrame = false }: RedditVideo = {},
  isOpened = false,
): string {
  const mode = isClosed ? "closed" : "open";
  const player = isFrame
    ? `<shreddit-embed></shreddit-embed>`
    : `<shreddit-aspect-ratio><shreddit-player-2></shreddit-player-2></shreddit-aspect-ratio>`;
  const post = (i: number, withVideo: boolean) => {
    const inner = `<shreddit-post id="post${i}">
      <a slot="full-post-link" id="open${i}" href="/r/x/comments/${i}/" style="position:absolute;inset:0" aria-label="Post ${i}"></a>
      <a slot="title" id="title${i}" href="/r/x/comments/${i}/" style="position:relative">Post number ${i}</a>
      <div slot="post-media-container" style="position:relative">${withVideo ? player : `<p>Words of post ${i}.</p>`}</div></shreddit-post>`;
    return isOpened ? inner : `<article>${inner}</article>`;
  };
  const posts = isOpened ? post(1, true) : [1, 2, 3, 4].map((i) => post(i, i === 2)).join("<hr>");
  return `<!doctype html><title>Posts</title><style>body{margin:0;font:16px system-ui}main{width:740px;margin:20px auto}</style>
  <main>${posts}${isOpened ? `<p><a id="reply" href="#r">A reply</a></p>` : ""}</main>
  <video id="source" hidden></video>${media.replace('"video"', '"#source"')}
  <script>
    const define = (name, html, mode = "open", ready) => customElements.define(name, class extends HTMLElement {
      connectedCallback() { const root = this.attachShadow({ mode }); root.innerHTML = html; ready?.(root, this); }
    });
    define("shreddit-post", '<style>:host{display:block;position:relative;padding:12px}</style><slot name="full-post-link"></slot><slot name="title"></slot><slot name="post-media-container"></slot><div data-testid="action-row" style="position:relative;margin-top:8px"><button aria-label="Upvote">+</button> <button aria-label="Downvote">-</button> <button>Comments</button></div>');
    define("shreddit-aspect-ratio", '<style>:host{display:block;height:400px;background:#000}</style><slot></slot>');
    define("shreddit-media-ui", '<div style="position:absolute;left:0;right:0;bottom:0;padding:8px"><button aria-label="Toggle playback">></button><button aria-label="Toggle fullscreen">[]</button></div>');
    define("shreddit-player-2", '<style>:host{display:block;position:relative;height:100%}video{width:100%;height:100%}</style><video playsinline ${video}></video><shreddit-media-ui></shreddit-media-ui>', "${mode}", (root) => {
      globalThis.redditVideo = root.querySelector("video");
      redditVideo.src = document.querySelector("#source").src;
      if (redditVideo.muted) redditVideo.play().catch(() => {});
    });
    define("shreddit-embed", '<iframe title="Video" style="width:100%;height:400px;border:0" src="/embed"></iframe>');
  </script>`;
}

/** The page of another site in a frame, about one video. */
export const embed = `<!doctype html><title>Embed</title><style>body{margin:0;background:#000}#player{position:relative;height:100vh}video{width:100%;height:100%}</style>
  <div id="player"><video></video><button aria-label="Full screen" style="position:absolute;bottom:0">[]</button></div>${media}`;
