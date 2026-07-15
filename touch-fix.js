"use strict";

bindDragHandle = function bindDragHandleWithTouch(handle, row) {
  let pointerId = null;
  let touchDragging = false;

  const begin = () => {
    row.classList.add("is-dragging");
  };

  const moveRowAt = (clientX, clientY) => {
    const candidate = document.elementFromPoint(clientX, clientY)?.closest(".manage-row");
    if (!candidate || candidate === row || candidate.parentElement !== elements.managerList) return;
    const rect = candidate.getBoundingClientRect();
    const before = clientY < rect.top + rect.height / 2;
    elements.managerList.insertBefore(row, before ? candidate : candidate.nextSibling);
    const panel = elements.managerList.getBoundingClientRect();
    if (clientY < panel.top + 55) elements.managerList.scrollTop -= 12;
    if (clientY > panel.bottom - 55) elements.managerList.scrollTop += 12;
  };

  const finishPointer = () => {
    if (pointerId === null) return;
    row.classList.remove("is-dragging");
    try { handle.releasePointerCapture(pointerId); } catch (_) {}
    pointerId = null;
    syncDraftOrderFromDom();
  };

  const finishTouch = () => {
    if (!touchDragging) return;
    touchDragging = false;
    row.classList.remove("is-dragging");
    syncDraftOrderFromDom();
  };

  handle.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch") return;
    if (event.button !== undefined && event.button !== 0) return;
    pointerId = event.pointerId;
    handle.setPointerCapture(pointerId);
    begin();
    event.preventDefault();
  });

  handle.addEventListener("pointermove", (event) => {
    if (pointerId !== event.pointerId) return;
    moveRowAt(event.clientX, event.clientY);
  });

  handle.addEventListener("pointerup", finishPointer);
  handle.addEventListener("pointercancel", finishPointer);

  handle.addEventListener("touchstart", (event) => {
    if (event.touches.length !== 1) return;
    touchDragging = true;
    begin();
    event.preventDefault();
  }, { passive: false });

  handle.addEventListener("touchmove", (event) => {
    if (!touchDragging || !event.touches.length) return;
    const touch = event.touches[0];
    moveRowAt(touch.clientX, touch.clientY);
    event.preventDefault();
  }, { passive: false });

  handle.addEventListener("touchend", finishTouch);
  handle.addEventListener("touchcancel", finishTouch);
};
