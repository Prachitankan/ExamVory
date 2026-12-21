'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AlertCircle, X } from 'lucide-react';

const EVENT_NAME = 'examvory:no-mock';

/**
 * Triggers the global non-navigating "There is no mock present" toast notification.
 */
export function notifyNoMock(label = 'this exam category', triggerEl = null) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(EVENT_NAME, {
      detail: {
        label: String(label || 'this exam category').trim(),
        triggerEl: triggerEl || document.activeElement
      }
    })
  );
}

export default function NoMockToast() {
  const [toast, setToast] = useState(null);
  const [announcement, setAnnouncement] = useState('');
  const popoverRef = useRef(null);
  const timerRef = useRef(null);
  const pausedRef = useRef(false);
  const triggerRef = useRef(null);
  const hasPopoverSupportRef = useRef(false);

  const clearAutoHide = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const hideToast = useCallback(
    (restoreFocus = false) => {
      clearAutoHide();
      const el = popoverRef.current;
      const shouldRestoreFocus =
        restoreFocus && el && document.activeElement && el.contains(document.activeElement);

      if (el && hasPopoverSupportRef.current) {
        try {
          if (el.matches(':popover-open')) {
            el.hidePopover();
          }
        } catch {
          // Ignore if popover is already closed
        }
      }

      setToast(null);

      if (shouldRestoreFocus && triggerRef.current && typeof triggerRef.current.focus === 'function') {
        requestAnimationFrame(() => {
          triggerRef.current?.focus();
        });
      }
    },
    [clearAutoHide]
  );

  const scheduleAutoHide = useCallback(() => {
    clearAutoHide();
    if (pausedRef.current) return;
    timerRef.current = setTimeout(() => {
      hideToast(false);
    }, 4200);
  }, [clearAutoHide, hideToast]);

  useEffect(() => {
    hasPopoverSupportRef.current =
      typeof HTMLElement !== 'undefined' && Object.hasOwn(HTMLElement.prototype, 'popover');

    const el = popoverRef.current;
    if (el && hasPopoverSupportRef.current) {
      el.setAttribute('popover', 'manual');
    }

    const handleEvent = (e) => {
      const label = e.detail?.label || 'this exam category';
      triggerRef.current = e.detail?.triggerEl || null;
      const msg = `There is no mock present in ${label} yet.`;

      setToast({
        id: Date.now(),
        label,
        message: msg
      });

      if (typeof document !== 'undefined' && typeof document.ariaNotify === 'function') {
        try {
          document.ariaNotify(msg);
        } catch {
          setAnnouncement('');
          requestAnimationFrame(() => setAnnouncement(msg));
        }
      } else {
        setAnnouncement('');
        requestAnimationFrame(() => setAnnouncement(msg));
      }
    };

    window.addEventListener(EVENT_NAME, handleEvent);
    return () => {
      window.removeEventListener(EVENT_NAME, handleEvent);
      clearAutoHide();
    };
  }, [clearAutoHide]);

  useEffect(() => {
    const el = popoverRef.current;
    if (!toast || !el) return;

    if (hasPopoverSupportRef.current) {
      el.setAttribute('popover', 'manual');
      try {
        if (!el.matches(':popover-open')) {
          el.showPopover();
        }
      } catch {
        // Fallback CSS handles display when top layer isn't available
      }
    }

    scheduleAutoHide();
  }, [toast, scheduleAutoHide]);

  return (
    <div role="region" aria-label="Notifications" className="no-mock-toast-region">
      <p className="visually-hidden">Exam mock availability notifications</p>
      <div aria-live="polite" aria-atomic="true" className="visually-hidden">
        {announcement}
      </div>

      <div
        ref={popoverRef}
        className={`no-mock-toast${toast ? ' is-visible' : ''}`}
        role="status"
        onMouseEnter={() => {
          pausedRef.current = true;
          clearAutoHide();
        }}
        onMouseLeave={() => {
          pausedRef.current = false;
          if (toast) scheduleAutoHide();
        }}
        onFocus={() => {
          pausedRef.current = true;
          clearAutoHide();
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) {
            pausedRef.current = false;
            if (toast) scheduleAutoHide();
          }
        }}
      >
        {toast && (
          <div className="no-mock-toast-inner">
            <div className="no-mock-toast-icon" aria-hidden="true">
              <AlertCircle size={18} />
            </div>
            <div className="no-mock-toast-body">
              <div className="no-mock-toast-title">There is no mock present</div>
              <p className="no-mock-toast-desc">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => hideToast(true)}
              className="no-mock-toast-close"
              aria-label="Close notification"
            >
              <X size={16} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
