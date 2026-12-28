// Turns a contenteditable element into a one-line text field, with the parts of the interface of an
// <input> which the Vomnibar uses.
//
// The Vomnibar can't use a real <input>. It lives in a cross-origin iframe, where WebKit won't let a
// script focus an <input> until the user has interacted with the iframe. Then the Vomnibar would open
// without a caret, and ignore the first key. A contenteditable element can be focused by placing the
// caret in it; see DomUtils.focusWhenShown.

export function createTextField(element) {
  const getRange = () => {
    const selection = element.ownerDocument.getSelection();
    const range = selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
    return range && element.contains(range.endContainer) ? range : null;
  };

  Object.defineProperties(element, {
    value: {
      configurable: true,
      get() {
        // contenteditable can produce non-breaking spaces, and pasted text can contain newlines.
        return element.textContent.replace(/[\xa0\n\r]/g, " ");
      },
      set(value) {
        element.textContent = value;
        element.setCaret(value.length);
      },
    },
    // The number of characters before the end of the selection.
    selectionEnd: {
      configurable: true,
      get() {
        const range = getRange();
        if (!range) {
          return element.textContent.length;
        }
        const before = element.ownerDocument.createRange();
        before.setStart(element, 0);
        before.setEnd(range.endContainer, range.endOffset);
        return before.toString().length;
      },
    },
  });

  element.setCaret = (offset) => {
    // The element has at most one text node after we've set its text.
    element.ownerDocument.getSelection().collapse(element.firstChild ?? element, offset);
  };

  element.addEventListener("input", () => {
    // Deleting all of the text can leave a <br> behind, which would hide the placeholder.
    if (element.textContent == "" && element.firstChild) {
      element.textContent = "";
    }
  });

  return element;
}
