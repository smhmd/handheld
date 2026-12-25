import { Dialog } from "@base-ui/react/dialog";

import { type HelpSpec } from "./kit.ts";

interface HelpProps extends HelpSpec {
  container: HTMLElement;
}

export function Help({ container, rows, onClose }: HelpProps) {
  return (
    <Dialog.Root open disablePointerDismissal onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal container={container}>
        <Dialog.Popup className="panel">
          <Dialog.Title className="title">Controls</Dialog.Title>
          <dl className="help">
            {rows.map(({ glyphs, label }) => (
              <div key={label}>
                <dt ref={(element) => element?.replaceChildren(...glyphs)} />
                <dd>{label}</dd>
              </div>
            ))}
          </dl>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
