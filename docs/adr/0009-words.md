# Words on screen

Somebody new to Handheld read "Look inside" as "open in a new tab". It described what the program does with its focus, which only makes sense to those who know that there are cards with an inside. So everything on screen follows these rules.

1. Say what the person gets, not what the program does: "More options", not "Look inside".
2. Use words that somebody who never read about Handheld understands. Terms from `CONTEXT.md` that are ours stay off the screen: card, stop, launcher, remote, passthrough, layer, place, deadzone.
3. One word for one thing, everywhere. What is "Open in new tab" in the bar is that in Controls, in settings and in the ring that fills while holding. Shared labels live in `src/shared/actions.ts`, `src/shared/sites.ts` and `src/host/controls.ts`, and are not typed again elsewhere.
4. At most three words on the bar. If it gets too long, shorten the words, not the font.
5. Sentences are short and sound spoken. Settings have a hint only where the label leaves people guessing.
6. Buttons pressed together have a + between them. Without one, each of them does it.

## The list

| Word                          | For                                                           | Not                                 |
| ----------------------------- | ------------------------------------------------------------- | ----------------------------------- |
| More options                  | an item's own small buttons                                   | look inside, inspect                |
| Right click                   | the page's own menu, on what has no buttons of its own        | more, context menu                  |
| Back                          | one step back, whatever that is                               | step out, done                      |
| Close                         | what is open on the page                                      | dismiss                             |
| Choose, Choose a link         | going into a group of buttons, or a text with links           | look inside                         |
| Leave video, Back to video    | from the video to the page, and from its buttons to the video | page, done                          |
| Player buttons                | what the site puts around its video                           | controls, the site's buttons        |
| Skip 10 seconds, Skip faster  | left and right in a video                                     | seek, scrub                         |
| Full screen, Exit full screen | the video filling the screen, and not                         | fullscreen                          |
| Tabs and bookmarks            | the list of places to go                                      | launcher                            |
| Previous tab, Next tab        |                                                               | tab left, tab right                 |
| Cursor, Cursor off            | the pointer moved by stick                                    | mouse mode                          |
| On, Off, Auto                 | Handheld on a site                                            | passthrough, who has the controller |
| Controls                      | the list of what every button does                            | shortcuts, bindings                 |
| Stick drift                   | how far a stick has to move to count                          | deadzone                            |

"Back" stands on the bar only where it is not plain what it goes back to: in an item, a frame or a video.

Considered: "Actions" for "More options" (what an action is needs explaining, and menus with three dots have taught people the other); "Give the controller to the page" for turning Handheld off (true, but an answer to a question nobody asks).
