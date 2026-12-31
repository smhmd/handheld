/**
 * Pages built the way x.com's are, which refuses test browsers: the window scrolls though the body
 * has the overflow, posts are placed absolutely and exist only near the screen, and every element
 * shares its first class name.
 */
const page = (
  isPost: boolean,
): string => `<!doctype html><title>Home / X</title><style>html,body,#react-root{height:100%;margin:0}body{overflow-y:scroll;font:15px/20px sans-serif}
.css-175oi2r{display:flex;flex-direction:column;box-sizing:border-box;position:relative;min-width:0}.row{flex-direction:row}.grow{flex:1}a,button{color:inherit;background:none;border:0;font:inherit;text-decoration:none}
#layout{flex-direction:row;justify-content:center}header{width:275px;flex:none}header>div{position:fixed;top:0;height:100%;width:275px}header a{padding:12px;display:block}
main{width:990px;flex-direction:row}#primary{width:600px;border:1px solid #ddd}#tabs{position:sticky;top:0;height:53px;background:#fffd;z-index:3}#side{width:350px;margin-left:30px}#side>div{position:sticky;top:0}
article{padding:12px 16px;outline-style:none;cursor:pointer}.avatar{width:40px;height:40px;background:#9bd}.photo{height:300px;background:#cde}.video{height:290px;background:#123}.video video{width:100%;height:100%}
#drawer{position:fixed;right:20px;bottom:0;width:400px;height:53px;background:#eee;z-index:4}[role=group] button{width:70px;height:20px;text-align:left}</style>
<div id="react-root"><div class="css-175oi2r r-13awgt0" id="layout"><header role="banner" class="css-175oi2r r-obd0qt"><div class="css-175oi2r r-aqfbo4"><nav aria-label="Primary" role="navigation" class="css-175oi2r r-eqz5dr">
${["Home", "Explore", "Notifications", "Messages", "Bookmarks", "Profile"].map((name) => `<a href="/${name}" role="link" class="css-175oi2r r-6koalj" id="nav-${name}">${name}</a>`).join("")}</nav></div></header>
<main role="main" class="css-175oi2r r-150rngu"><div class="css-175oi2r r-kemksi" id="primary" data-testid="primaryColumn"><div class="css-175oi2r r-aqfbo4 row" id="tabs"><a href="/home" role="tab" class="css-175oi2r r-1awozwy grow">For you</a><a href="/following" role="tab" class="css-175oi2r r-1awozwy grow">Following</a></div>
<div class="css-175oi2r r-14lw9ot" style="height:110px;padding:16px"><div class="css-175oi2r row"><div class="css-175oi2r avatar"></div><div role="textbox" contenteditable="true" tabindex="0" aria-label="Post text" class="css-175oi2r grow" style="height:40px"></div></div><button role="button" class="css-175oi2r r-sdzlij" id="post">Post</button></div>
<section role="region" class="css-175oi2r"><div aria-label="Timeline: Your Home Timeline" class="css-175oi2r"><div id="feed" style="position:relative"></div></div></section></div>
<div class="css-175oi2r r-aqfbo4" id="side" data-testid="sidebarColumn"><div class="css-175oi2r"><input aria-label="Search query" placeholder="Search"><h2>Trending</h2>${[1, 2, 3, 4].map((i) => `<div class="css-175oi2r r-1mmae3n" role="link" tabindex="0" style="height:70px;cursor:pointer" id="trend${i}">Trend ${i}</div>`).join("")}</div></div></main></div></div>
<div id="drawer" class="css-175oi2r r-aqfbo4" data-testid="DMDrawer"><button role="button" class="css-175oi2r" id="messages">Messages</button></div>
<script>
const D = (cls, inner, extra = "") => '<div class="css-175oi2r ' + cls + '" ' + extra + '>' + inner + '</div>';
const kind = (i) => OPEN && i === 0 ? "open" : ["text", "photo", "long", "video", "text", "photo"][i % 6];
const tall = { open: 560, text: 118, photo: 430, long: 1070, video: 430 };
const OPEN = ${isPost};
if (OPEN) { history.replaceState(null, "", "/user0/status/0"); }
const N = 120, tops = [0]; for (let i = 0; i < N; i++) tops.push(tops[i] + tall[kind(i)]);
const actions = (i) => D("", D("r-1kbdv8c row", ["reply", "retweet", "like", "bookmark", "share"].map((b) => D("r-18u37iz grow", '<button role="button" aria-label="' + b + '" data-testid="' + b + '" class="css-175oi2r" id="' + b + i + '"><svg width="18" height="18"></svg></button>')).join(""), 'role="group" aria-label="replies, reposts, likes"'));
// The post the page is about: not focusable, its time below, and a box to reply in after it.
const opened = () => D("r-1igl3o0 r-qklmqi", D("", '<article role="article" tabindex="-1" data-testid="tweet" id="open" style="cursor:default" class="css-175oi2r r-18u37iz r-1udh08x">' + D("r-eqz5dr r-16y2uox",
  D("r-18u37iz row", D("r-18kxxzh", '<a href="/user0" role="link" tabindex="-1" aria-hidden="true" class="css-175oi2r avatar"></a>', 'data-testid="Tweet-User-Avatar"') + D("r-1iusvr4 grow", '<a href="/user0" role="link" class="css-175oi2r r-1wbh5a2" id="name0">Name 0</a><a href="/user0" role="link" tabindex="-1" class="css-175oi2r">@user0</a>', 'data-testid="User-Name"') + '<button aria-label="More" role="button" data-testid="caret" class="css-175oi2r" id="caret0">\\u2026</button>') +
  D("", "What the video is about", 'data-testid="tweetText" lang="en"') +
  D("r-9aw3ui", D("r-1p0dtai", D("video", '<button role="button" aria-label="Play this video" class="css-175oi2r" style="position:absolute;left:250px;top:120px;width:60px;height:60px" id="play0" onclick="document.title = &quot;Played&quot;">\\u25b6</button>', 'data-testid="videoPlayer"'))) +
  D("r-12kyg2d row", '<a href="/user0/status/0" role="link" class="css-1jxf684" id="time0"><time>9:41 AM</time></a>') + actions(0)) + '</article>' +
  D("row", '<div role="textbox" contenteditable="true" tabindex="0" aria-label="Post your reply" class="css-175oi2r grow" style="height:40px" id="answer"></div>', 'data-testid="inline_reply_offscreen"')));
const post = (i) => { if (OPEN && i === 0) return opened(); const k = kind(i), u = "user" + i;
  const media = k === "photo" ? D("r-9aw3ui", D("r-1p0dtai", '<a href="/' + u + '/status/' + i + '/photo/1" role="link" class="css-175oi2r r-1pi2tsx" id="photo' + i + '">' + D("photo", "") + '</a>')) : k === "video" ? D("r-9aw3ui", D("r-1p0dtai", D("video", '<video muted></video><button role="button" aria-label="Play this video" class="css-175oi2r" style="position:absolute;left:250px;top:120px;width:60px;height:60px" id="play' + i + '">\\u25b6</button>', 'data-testid="videoPlayer"'))) : "";
  const text = k === "long" ? "Words upon words. ".repeat(180) : "Something short about " + i;
  return D("r-1igl3o0 r-qklmqi", D("", '<article role="article" tabindex="0" data-testid="tweet" id="post' + i + '" class="css-175oi2r r-18u37iz r-1udh08x">' + D("r-eqz5dr r-16y2uox", D("r-16y2uox", D("", "") + D("r-18u37iz row",
    D("r-18kxxzh", '<a href="/' + u + '" role="link" tabindex="-1" aria-hidden="true" class="css-175oi2r avatar"></a>', 'data-testid="Tweet-User-Avatar"') +
    D("r-1iusvr4 grow",
      D("r-zl2h9q row", D("r-1awozwy row grow", '<a href="/' + u + '" role="link" class="css-175oi2r r-1wbh5a2" id="name' + i + '">Name ' + i + '</a><a href="/' + u + '" role="link" tabindex="-1" class="css-175oi2r">@' + u + '</a><a href="/' + u + '/status/' + i + '" role="link" class="css-1jxf684" id="time' + i + '"><time>1h</time></a>', 'data-testid="User-Name"') + '<button aria-label="More" role="button" data-testid="caret" class="css-175oi2r" id="caret' + i + '">\\u2026</button>') +
      D("", D("", text, 'data-testid="tweetText" lang="en"')) + media +
      D("", D("r-1kbdv8c row", ["reply", "retweet", "like", "views", "share"].map((b) => D("r-18u37iz grow", '<button role="button" data-testid="' + b + '" class="css-175oi2r" id="' + b + i + '">' + b + '</button>')).join(""), 'role="group" aria-label="replies, reposts, likes"')))))) + '</article>')); };
feed.style.minHeight = tops[N] + "px";
function draw() { const top = scrollY - feed.getBoundingClientRect().top - scrollY; const from = -feed.getBoundingClientRect().top - 700, to = from + innerHeight + 1500;
  for (const c of [...feed.children]) { const i = +c.dataset.i; if (tops[i + 1] < from || tops[i] > to) c.remove(); }
  for (let i = 0; i < N; i++) if (tops[i + 1] >= from && tops[i] <= to && !feed.querySelector('[data-i="' + i + '"]')) { const c = document.createElement("div"); c.className = "css-175oi2r"; c.dataset.testid = "cellInnerDiv"; c.dataset.i = i; c.style.cssText = "position:absolute;width:100%;transition:opacity .3s;height:" + tall[kind(i)] + "px;transform:translateY(" + tops[i] + "px)"; c.innerHTML = post(i); feed.append(c); } }
addEventListener("scroll", () => requestAnimationFrame(draw)); draw();
</script>`;

export const xPage = page(false);
/** One of its posts, opened, with the replies below. */
export const xPost = page(true);
