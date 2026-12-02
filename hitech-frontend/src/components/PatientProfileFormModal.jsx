
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "framer-motion";

import {
  FileText,
  HeartPulse,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";

import "./PatientProfileFormModal.css";

                                                    
                                                        

export default function PatientProfileFormModal({
  title,
  onClose,
  onSubmit,
  children,
  size = "lg",
  submitLabel = "Save",
  submitDisabled = false,
}) {
  const titleId = useId();
  const modalRef = useRef(null);
  const reducedMotion = useReducedMotion();

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

                                        
  const Icon = /vital/i.test(title)
    ? HeartPulse
    : /allerg/i.test(title)
      ? ShieldAlert
      : /document|upload/i.test(title)
        ? Upload
        : /medical|history/i.test(title)
          ? Plus
          : FileText;

                                         
                                   
                                         

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    const frame = requestAnimationFrame(() => {
      const first = modalRef.current?.querySelector(
        "input:not([disabled]), select:not([disabled]), textarea:not([disabled])"
      );

      (
        first ||
        modalRef.current?.querySelector("button")
      )?.focus();
    });

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current?.();
        return;
      }

      if (
        event.key !== "Tab" ||
        !modalRef.current
      ) {
        return;
      }

      const focusable = Array.from(
        modalRef.current.querySelectorAll(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]'
        )
      ).filter(
        (element) =>
          element.getClientRects().length > 0
      );

      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      const isInside =
        modalRef.current.contains(
          document.activeElement
        );

      if (
        event.shiftKey &&
        (
          !isInside ||
          document.activeElement === first
        )
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (
          !isInside ||
          document.activeElement === last
        )
      ) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      cancelAnimationFrame(frame);

      document.removeEventListener(
        "keydown",
        handleKeyDown
      );

      document.body.style.overflow =
        previousOverflow;

      if (previousFocus?.isConnected) {
        previousFocus.focus();
      }
    };
  }, []);

  if (typeof document === "undefined") {
    return null;
  }

                                         
                                       
                                         

  return createPortal(
    <motion.div
      className="htpf-overlay"
      initial={{
        opacity: reducedMotion ? 1 : 0,
      }}
      animate={{ opacity: 1 }}
      transition={{
        duration: reducedMotion ? 0 : 0.18,
      }}
      onMouseDown={(event) => {
        if (
          event.target === event.currentTarget
        ) {
          onClose?.();
        }
      }}
    >
      <motion.section
        ref={modalRef}
        className={`htpf-dialog htpf-dialog--${
          ["sm", "lg", "xl"].includes(size)
            ? size
            : "lg"
        }`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        initial={
          reducedMotion
            ? false
            : {
                opacity: 0,
                y: 22,
                scale: 0.965,
                rotateX: -3,
              }
        }
        animate={{
          opacity: 1,
          y: 0,
          scale: 1,
          rotateX: 0,
        }}
        transition={{
          type: "spring",
          stiffness: 325,
          damping: 30,
        }}
      >
        {            }

        <header className="htpf-header">
          <span
            className="htpf-header-icon"
            aria-hidden="true"
          >
            <Icon size={23} />
          </span>

          <div className="htpf-heading">
            <h2 id={titleId}>
              {title}
            </h2>

            <p>
              Hi Tech Diagnostic Centre ·
              Patient Profile
            </p>
          </div>

          <button
            type="button"
            className="htpf-close"
            aria-label="Close form"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>

        {                          }

        <form
          className="htpf-form"
          onSubmit={onSubmit}
        >
          <div className="htpf-body">
            {children}
          </div>

          {                  }

          <footer className="htpf-footer">
            <span className="htpf-footer-note">
              <ShieldCheck
                size={15}
                aria-hidden="true"
              />

              Patient record form
            </span>

            <div className="htpf-footer-actions">
              <button
                type="button"
                className="htpf-cancel"
                onClick={onClose}
              >
                Cancel
              </button>

              <motion.button
                type="submit"
                className="htpf-save"
                disabled={submitDisabled}
                whileHover={
                  reducedMotion || submitDisabled
                    ? undefined
                    : { y: -2 }
                }
                whileTap={
                  reducedMotion || submitDisabled
                    ? undefined
                    : { scale: 0.97 }
                }
              >
                <FileText
                  size={16}
                  aria-hidden="true"
                />

                {submitLabel}
              </motion.button>
            </div>
          </footer>
        </form>
      </motion.section>
    </motion.div>,
    document.body
  );
}
