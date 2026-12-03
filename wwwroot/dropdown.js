let closeOpenDropdown;
let nextMenuId = 0;

export function dropdown({ label, caption, choices, selected, disabled = false, choose }) {
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'dropdown-trigger';
  trigger.disabled = disabled;
  trigger.textContent = caption;
  trigger.setAttribute('aria-label', label + '：' + caption);
  trigger.setAttribute('aria-haspopup', 'menu');
  trigger.setAttribute('aria-expanded', 'false');

  function open(last = false) {
    if (disabled) return;
    closeOpenDropdown?.();
    const panel = document.createElement('div');
    panel.className = 'dropdown-panel';
    const listeners = new AbortController();
    const { signal } = listeners;
    let parentOption;
    const close = (returnFocus = false) => {
      listeners.abort();
      panel.remove();
      trigger.setAttribute('aria-expanded', 'false');
      trigger.removeAttribute('aria-controls');
      closeOpenDropdown = undefined;
      if (returnFocus) trigger.focus();
    };
    closeOpenDropdown = close;

    function menu(items, title, parent) {
      const list = document.createElement('div');
      list.className = 'dropdown-menu';
      list.setAttribute('role', 'menu');
      list.setAttribute('aria-label', title);
      list.id = 'dropdown-menu-' + ++nextMenuId;
      for (const item of items) {
        const option = document.createElement('button');
        option.type = 'button';
        option.tabIndex = -1;
        option.textContent = item.label;
        option.setAttribute('role', item.children ? 'menuitem' : 'menuitemradio');
        if (item.children) {
          option.setAttribute('aria-haspopup', 'menu');
          option.setAttribute('aria-expanded', 'false');
        } else {
          option.setAttribute('aria-checked', String(item.value === selected));
        }
        option.onclick = () => {
          if (item.children) {
            parentOption?.setAttribute('aria-expanded', 'false');
            panel.children[1]?.remove();
            parentOption = option;
            const child = menu(item.children, item.label, option);
            panel.append(child);
            option.setAttribute('aria-expanded', 'true');
            option.setAttribute('aria-controls', child.id);
            position();
            (child.querySelector('[aria-checked="true"]') ?? child.firstElementChild).focus();
          } else {
            trigger.textContent = item.caption ?? item.label;
            trigger.setAttribute('aria-label', label + '：' + trigger.textContent);
            selected = item.value;
            close(true);
            choose(item.value);
          }
        };
        list.append(option);
      }
      list.onkeydown = (event) => {
        const buttons = [...list.children];
        const index = buttons.indexOf(document.activeElement);
        switch (event.key) {
          case 'ArrowDown':
            buttons[(index + 1) % buttons.length].focus();
            break;
          case 'ArrowUp':
            buttons[(index + buttons.length - 1) % buttons.length].focus();
            break;
          case 'Home':
            buttons[0].focus();
            break;
          case 'End':
            buttons.at(-1).focus();
            break;
          case 'ArrowRight':
            if (buttons[index]?.hasAttribute('aria-haspopup')) buttons[index].click();
            break;
          case 'ArrowLeft':
            if (parent) {
              list.remove();
              parent.setAttribute('aria-expanded', 'false');
              parent.removeAttribute('aria-controls');
              parent.focus();
              position();
            }
            break;
          case 'Escape':
            close(true);
            break;
          case 'Tab':
            close(true);
            return;
          default:
            return;
        }
        event.preventDefault();
        event.stopPropagation();
      };
      return list;
    }

    function position() {
      const rect = trigger.getBoundingClientRect();
      const left = Math.max(8, Math.min(rect.left, innerWidth - panel.offsetWidth - 8));
      panel.style.left = left + 'px';
      panel.style.top =
        (rect.bottom + panel.offsetHeight + 8 <= innerHeight
          ? rect.bottom + 4
          : Math.max(8, rect.top - panel.offsetHeight - 4)) + 'px';
    }
    const root = menu(choices, label);
    panel.append(root);
    document.body.append(panel);
    trigger.setAttribute('aria-controls', root.id);
    trigger.setAttribute('aria-expanded', 'true');
    position();
    (last
      ? root.lastElementChild
      : (root.querySelector('[aria-checked="true"]') ?? root.firstElementChild)
    ).focus();
    document.addEventListener(
      'pointerdown',
      (event) => {
        if (!panel.contains(event.target) && event.target !== trigger) close();
      },
      { signal },
    );
    window.addEventListener('resize', position, { signal });
    document.addEventListener('scroll', position, { capture: true, signal });
  }
  trigger.onclick = () =>
    trigger.getAttribute('aria-expanded') === 'true' ? closeOpenDropdown(true) : open();
  trigger.onkeydown = (event) => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      open(event.key === 'ArrowUp');
    }
  };
  return trigger;
}
