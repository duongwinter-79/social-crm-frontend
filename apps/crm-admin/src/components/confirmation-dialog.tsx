import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { Button } from "@social-crm/ui";
import "./confirmation-dialog.css";

type ConfirmationDetail = {
  label: string;
  value: string;
};

type ConfirmationDialogProps = {
  open: boolean;
  title: string;
  description: string;
  details?: ConfirmationDetail[];
  warning?: string;
  /** Why the last try failed. */
  error?: string;
  confirmLabel: string;
  cancelLabel: string;
  pendingLabel?: string;
  isPending?: boolean;
  confirmVariant?: "danger" | "primary";
  confirmDisabled?: boolean;
  /** Fields to fill in before confirming. */
  children?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmationDialog(props: ConfirmationDialogProps) {
  return props.open ? <OpenDialog {...props} /> : null;
}

function OpenDialog(props: ConfirmationDialogProps) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  // The browser keeps the focus inside, and closing returns it to where it was.
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  // While saving, the answer is on its way: it has to be seen.
  const cancel = () => {
    if (!props.isPending) props.onCancel();
  };

  return (
    <dialog
      ref={dialog}
      className="confirmation-dialog-backdrop"
      role="alertdialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
      // A click beside it must not throw away what was typed.
      onMouseDown={(event) => event.target === event.currentTarget && !props.children && cancel()}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        // The window behind it also closes on Escape.
        event.stopPropagation();
        cancel();
      }}
      // The back gesture on a phone. A file field inside sends the same event.
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        cancel();
      }}
    >
      <section className="confirmation-dialog">
        <div className="confirmation-dialog__body">
          <div className="confirmation-dialog__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
              <path d="M10.3 4.3 2.8 17.1A2 2 0 0 0 4.5 20h15a2 2 0 0 0 1.7-2.9L13.7 4.3a2 2 0 0 0-3.4 0Z" />
            </svg>
          </div>
          <h2 id={`${id}-title`} className="confirmation-dialog__title">{props.title}</h2>
          <p id={`${id}-description`} className="confirmation-dialog__description">{props.description}</p>
          {props.details?.length ? (
            <div className="confirmation-dialog__details">
              {props.details.map((detail) => (
                <div key={detail.label} className="confirmation-dialog__detail">
                  <span className="confirmation-dialog__detail-label">{detail.label}</span>
                  <span className="confirmation-dialog__detail-value">{detail.value}</span>
                </div>
              ))}
            </div>
          ) : null}
          {props.children}
          {props.warning ? <div className="confirmation-dialog__warning">{props.warning}</div> : null}
          {props.error ? <div role="alert" className="confirmation-dialog__warning confirmation-dialog__warning--error">{props.error}</div> : null}
        </div>
        <footer className="confirmation-dialog__actions">
          <Button variant="secondary" onClick={cancel} disabled={props.isPending}>
            {props.cancelLabel}
          </Button>
          <Button variant={props.confirmVariant ?? "danger"} onClick={props.onConfirm} disabled={props.isPending || props.confirmDisabled}>
            {props.isPending && props.pendingLabel ? props.pendingLabel : props.confirmLabel}
          </Button>
        </footer>
      </section>
    </dialog>
  );
}
