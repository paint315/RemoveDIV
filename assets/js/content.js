// ===== Состояние =====
let deleteEnabled = false;
let borderEnabled = false;
let imageButtonEnabled = false;

// ===== История удалений =====
const history = [];
let historyIndex = -1;
const MAX_HISTORY = 10;

// ===== Внедрение CSS для анимации =====
function injectStyles() {
  const style = document.createElement('style');
  style.textContent = `
    .div-manager-fade-out {
      animation: divManagerFadeOut 0.3s ease forwards;
    }
    @keyframes divManagerFadeOut {
      0% { opacity: 1; transform: scale(1); }
      100% { opacity: 0; transform: scale(0.8); }
    }
  `;
  document.head.appendChild(style);
}
injectStyles();

// ===== Функция удаления с анимацией и сохранением в историю =====
function removeWithAnimation(element) {
  if (!element || !element.isConnected) return;

  const parent = element.parentNode;
  const nextSibling = element.nextSibling;

  if (historyIndex < history.length - 1) {
    history.splice(historyIndex + 1);
  }
  history.push({ element, parent, nextSibling });
  if (history.length > MAX_HISTORY) history.shift();
  historyIndex = history.length - 1;

  element.classList.add('div-manager-fade-out');
  setTimeout(() => {
    if (element.isConnected) element.remove();
  }, 300);
}

// ===== Undo / Redo =====
function undoDelete() {
  if (historyIndex < 0) return;
  const entry = history[historyIndex];
  if (entry && entry.parent) {
    if (entry.nextSibling) {
      entry.parent.insertBefore(entry.element, entry.nextSibling);
    } else {
      entry.parent.appendChild(entry.element);
    }
    entry.element.classList.remove('div-manager-fade-out');
    entry.element.style.outline = '';
    entry.element.classList.remove('div-manager-border');
    historyIndex--;
  } else {
    history.splice(historyIndex, 1);
    historyIndex--;
  }
}

function redoDelete() {
  if (historyIndex >= history.length - 1) return;
  historyIndex++;
  const entry = history[historyIndex];
  if (entry && entry.element && entry.element.isConnected) {
    entry.element.classList.add('div-manager-fade-out');
    setTimeout(() => {
      if (entry.element.isConnected) entry.element.remove();
    }, 300);
  } else {
    history.splice(historyIndex, 1);
    historyIndex--;
  }
}

// ===== Загрузка настроек =====
chrome.storage.local.get(
  ['deleteEnabled', 'borderEnabled', 'imageButtonEnabled'],
  (result) => {
    deleteEnabled = result.deleteEnabled ?? false;
    borderEnabled = result.borderEnabled ?? false;
    imageButtonEnabled = result.imageButtonEnabled ?? false;
    console.log('🔵 Настройки:', { deleteEnabled, borderEnabled, imageButtonEnabled });
  }
);

// ===== Слушаем сообщения от popup =====
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'toggleDelete') {
    deleteEnabled = message.enabled;
  } else if (message.action === 'toggleBorder') {
    borderEnabled = message.enabled;
    if (!borderEnabled) {
      document.querySelectorAll('.div-manager-border').forEach(el => {
        el.classList.remove('div-manager-border');
        el.style.outline = '';
      });
    }
  } else if (message.action === 'toggleImageButton') {
    imageButtonEnabled = message.enabled;
    if (!imageButtonEnabled) {
      document.querySelectorAll('.div-manager-border-imgbtn').forEach(el => {
        el.classList.remove('div-manager-border-imgbtn');
        el.style.outline = '';
      });
    }
  } else if (message.action === 'undo') {
    undoDelete();
  } else if (message.action === 'redo') {
    redoDelete();
  }
});

// ============================================================
// ГЛАВНЫЙ ОБРАБОТЧИК КЛИКА В ФАЗЕ ЗАХВАТА
// ============================================================
document.addEventListener('click', function(event) {
  if (!deleteEnabled && !imageButtonEnabled) return;

  const target = event.target;

  // ---- 1. БЛОКИРОВКА СКРИПТОВ (всегда, если включён хотя бы один режим) ----
  const interactive = target.closest('a, input:not([type="button"]):not([type="submit"]):not([type="reset"]), select, textarea, [onclick]');
  if (interactive) {
    event.preventDefault();
    event.stopPropagation();
    console.log('🚫 Блокировка скрипта на:', interactive.tagName);
    // НЕ ВОЗВРАЩАЕМСЯ, чтобы дать возможность удалить элемент, если нужно
  }

  // ---- 2. УДАЛЕНИЕ ИЗОБРАЖЕНИЙ, КНОПОК, ВИДЕО, ССЫЛОК (если включён режим) ----
  if (imageButtonEnabled) {
    const imgBtnVideoLink = target.closest('img, button, video, a, input[type="button"], input[type="submit"], input[type="reset"]');
    if (imgBtnVideoLink) {
      removeWithAnimation(imgBtnVideoLink);
      event.preventDefault();
      event.stopPropagation();
      console.log('🗑 Удаление картинки/кнопки/видео/ссылки');
      return;
    }
  }

  // ---- 3. УДАЛЕНИЕ DIV (если включён режим) ----
  if (deleteEnabled) {
    const div = target.closest('div');
    if (div) {
      // Не удаляем div, если клик был по интерактивному элементу внутри (например, ссылке, кнопке)
      // Но если интерактивный элемент уже был удалён на шаге 2, то div может быть удалён.
      // Проверяем, не является ли сам клик по интерактивному элементу внутри div
      // Если интерактивный элемент был обработан на шаге 2, то мы уже вернулись, поэтому здесь div не удалится.
      // Однако если imageButtonEnabled выключен, то ссылка не была удалена, и мы должны пропустить удаление div.
      // Поэтому проверяем, есть ли под мышкой интерактивный элемент, и если он не был удалён, то пропускаем удаление div.
      const innerInteractive = target.closest('a, input, select, textarea, button, img, video, [onclick]');
      if (innerInteractive) {
        // Если внутри div есть интерактивный элемент, не удаляем div
        return;
      }
      removeWithAnimation(div);
      event.preventDefault();
      event.stopPropagation();
      console.log('🗑 Удаление div');
    }
  }
}, true);

// ============================================================
// ПОДСВЕТКА ГРАНИЦ (mouseover / mouseout)
// ============================================================
document.addEventListener('mouseover', function(event) {
  const target = event.target;

  if (borderEnabled) {
    const div = target.closest('div');
    if (div) {
      div.classList.add('div-manager-border');
      div.style.outline = '2px dashed #ff6b6b';
      div.style.outlineOffset = '2px';
    }
  }

  if (imageButtonEnabled) {
    const imgBtnVideoLink = target.closest('img, button, video, a, input[type="button"], input[type="submit"], input[type="reset"]');
    if (imgBtnVideoLink) {
      imgBtnVideoLink.classList.add('div-manager-border-imgbtn');
      imgBtnVideoLink.style.outline = '2px dashed #4a90d9';
      imgBtnVideoLink.style.outlineOffset = '2px';
    }
  }
});

document.addEventListener('mouseout', function(event) {
  const target = event.target;

  if (borderEnabled) {
    const div = target.closest('div');
    if (div) {
      div.classList.remove('div-manager-border');
      div.style.outline = '';
    }
  }

  if (imageButtonEnabled) {
    const imgBtnVideoLink = target.closest('img, button, video, a, input[type="button"], input[type="submit"], input[type="reset"]');
    if (imgBtnVideoLink) {
      imgBtnVideoLink.classList.remove('div-manager-border-imgbtn');
      imgBtnVideoLink.style.outline = '';
    }
  }
});