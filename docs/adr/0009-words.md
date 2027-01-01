# Words on screen

Somebody new to Handheld read "Look inside" as "open in a new tab". The next try was "More options", for what are not options, and "Turn Handheld off here", which leaves people asking where. So a word on screen has to pass two questions before any other rule: is it literally true, and is it the word people already use for this?

1. Take the word everybody knows if there is one: "Disable Handheld", "Switch to tab", "Stick deadzone". A plainer word of our own is one more to learn.
2. Use words that somebody who never read about Handheld understands. Terms from `CONTEXT.md` that are ours stay off the screen: card, stop, launcher, remote, passthrough, layer, place.
3. One word for one thing, everywhere. What is "Open in new tab" in the bar is that in Controls, in settings and in the ring that fills while holding. Shared labels live in `src/shared/actions.ts`, `src/shared/sites.ts` and `src/host/controls.ts`, and are not typed again elsewhere.
4. At most three words on the bar. If it gets too long, shorten the words, not the font.
5. Sentences are short and sound spoken. Settings have a hint only where the label leaves people guessing.
6. Buttons pressed together have a + between them. Without one, each of them does it.

## The list

| Word                          | For                                                                               | Not                               |
| ----------------------------- | --------------------------------------------------------------------------------- | --------------------------------- |
| Peek                          | going to the small buttons or links of an item, a row, a text, a frame or a video | look inside, more options, choose |
| Right click                   | the page's own menu, with the cursor                                              | more, context menu                |
| Back                          | one step back, whatever that is                                                   | step out, done                    |
| Close                         | what is open on the page                                                          | dismiss                           |
| Leave video, Back to video    | from the video to the page, and from its buttons to the video                     | page, done                        |
| Player controls               | what the site puts around its video                                               | player buttons                    |
| Skip 10 seconds, Skip faster  | left and right in a video                                                         | seek, scrub                       |
| Full screen, Exit full screen | the video filling the screen, and not                                             | fullscreen                        |
| Tabs and bookmarks            | the list of places to go                                                          | launcher                          |
| Previous tab, Next tab        |                                                                                   | tab left, tab right               |
| Cursor, Cursor off            | the pointer moved by stick                                                        | mouse mode                        |
| Enable, Disable               | Handheld on a site. The choices are Auto, Enabled and Disabled                    | turn on, turn off, here           |
| Controls                      | the list of what every button does                                                | shortcuts, bindings               |
| Stick deadzone                | how far a stick has to move to count                                              | stick drift                       |

Two things are said in a sentence, and say what to do: "Click or touch this page once to hear it. This site blocks controllers." and, in Firefox, "This site blocks controllers. Use the mouse, a touch or the keyboard here."

"Back" stands on the bar only where it is not plain what it goes back to: in an item, a frame or a video.

Peek stands next to Open on the bar, and the two explain each other: one takes you there, the other does not.

Considered for Peek: "More options" (they are not options), "Buttons" (some are links, and a controller has buttons too), "Step in" (next to Open it could mean the same), the names of what is inside (true, but as long as a channel's name, and different on every item).
