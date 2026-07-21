// ===== Языковые строки =====
const i18n = {
  ru: {
    appName: '🧩 Div Manager',
    masterLabel: 'Включить расширение',
    masterDesc: 'Активирует все режимы',
    accordionTitle: '⚙️ Расширенные настройки',
    labelDelete: 'Удаление div',
    descDelete: 'Клик для удаления',
    labelBorder: 'Отображать границы',
    descBorder: 'Подсветка div при наведении',
    labelImgBtn: 'Картинки, кнопки и видео',
    descImgBtn: 'Удаление и подсветка',
    footerText: '⚡ Работает на всех сайтах',
    undoTitle: 'Отменить удаление',
    redoTitle: 'Вернуть удаление'
  },
  en: {
    appName: '🧩 Div Manager',
    masterLabel: 'Enable extension',
    masterDesc: 'Activates all modes',
    accordionTitle: '⚙️ Advanced settings',
    labelDelete: 'Delete div',
    descDelete: 'Click to delete',
    labelBorder: 'Show borders',
    descBorder: 'Highlight div on hover',
    labelImgBtn: 'Images, buttons & video',
    descImgBtn: 'Delete and highlight',
    footerText: '⚡ Works on all sites',
    undoTitle: 'Undo deletion',
    redoTitle: 'Redo deletion'
  }
};

// ===== Применение языка =====
function applyLanguage(lang) {
  const elements = document.querySelectorAll('[data-i18n]');
  elements.forEach(el => {
    const key = el.dataset.i18n;
    if (i18n[lang] && i18n[lang][key]) {
      el.textContent = i18n[lang][key];
    }
  });
  document.getElementById('undoBtn').title = i18n[lang].undoTitle;
  document.getElementById('redoBtn').title = i18n[lang].redoTitle;
}

// ===== Загрузка состояния =====
document.addEventListener('DOMContentLoaded', () => {
  const masterToggle = document.getElementById('masterToggle');
  const toggleDelete = document.getElementById('toggleDelete');
  const toggleBorder = document.getElementById('toggleBorder');
  const toggleImageButton = document.getElementById('toggleImageButton');
  const undoBtn = document.getElementById('undoBtn');
  const redoBtn = document.getElementById('redoBtn');
  const langRadios = document.querySelectorAll('input[name="lang"]');
  const accordionHeader = document.getElementById('accordionHeader');
  const accordionBody = document.getElementById('accordionBody');
  const accordionArrow = document.querySelector('.accordion-arrow');

  // ===== Шторка (аккордеон) =====
  accordionHeader.addEventListener('click', () => {
    const isOpen = accordionBody.classList.toggle('open');
    accordionArrow.classList.toggle('open', isOpen);
  });

  // ===== Функция обновления мастер-переключателя на основе трёх =====
  function updateMasterFromChildren() {
    const allOn = toggleDelete.checked && toggleBorder.checked && toggleImageButton.checked;
    masterToggle.checked = allOn;
  }

  // ===== Загрузка сохранённых настроек =====
  chrome.storage.local.get(
    ['deleteEnabled', 'borderEnabled', 'imageButtonEnabled', 'language'],
    (result) => {
      const del = result.deleteEnabled ?? false;
      const border = result.borderEnabled ?? false;
      const img = result.imageButtonEnabled ?? false;
      toggleDelete.checked = del;
      toggleBorder.checked = border;
      toggleImageButton.checked = img;

      updateMasterFromChildren();

      const savedLang = result.language || 'ru';
      const radio = document.querySelector(`input[name="lang"][value="${savedLang}"]`);
      if (radio) radio.checked = true;
      applyLanguage(savedLang);
    }
  );

  // ===== Мастер-переключатель =====
  masterToggle.addEventListener('change', () => {
    const enabled = masterToggle.checked;
    toggleDelete.checked = enabled;
    toggleBorder.checked = enabled;
    toggleImageButton.checked = enabled;

    chrome.storage.local.set({
      deleteEnabled: enabled,
      borderEnabled: enabled,
      imageButtonEnabled: enabled
    });

    sendMessageToActiveTab({ action: 'toggleDelete', enabled });
    sendMessageToActiveTab({ action: 'toggleBorder', enabled });
    sendMessageToActiveTab({ action: 'toggleImageButton', enabled });
  });

  // ===== Обработчики отдельных переключателей =====
  toggleDelete.addEventListener('change', () => {
    const enabled = toggleDelete.checked;
    chrome.storage.local.set({ deleteEnabled: enabled });
    sendMessageToActiveTab({ action: 'toggleDelete', enabled });
    updateMasterFromChildren();
  });

  toggleBorder.addEventListener('change', () => {
    const enabled = toggleBorder.checked;
    chrome.storage.local.set({ borderEnabled: enabled });
    sendMessageToActiveTab({ action: 'toggleBorder', enabled });
    updateMasterFromChildren();
  });

  toggleImageButton.addEventListener('change', () => {
    const enabled = toggleImageButton.checked;
    chrome.storage.local.set({ imageButtonEnabled: enabled });
    sendMessageToActiveTab({ action: 'toggleImageButton', enabled });
    updateMasterFromChildren();
  });

  // ===== Кнопки undo/redo =====
  undoBtn.addEventListener('click', () => {
    sendMessageToActiveTab({ action: 'undo' });
  });

  redoBtn.addEventListener('click', () => {
    sendMessageToActiveTab({ action: 'redo' });
  });

  // ===== Переключение языка =====
  langRadios.forEach(radio => {
    radio.addEventListener('change', (e) => {
      if (e.target.checked) {
        const lang = e.target.value;
        chrome.storage.local.set({ language: lang });
        applyLanguage(lang);
      }
    });
  });
});

// ===== Отправка сообщения в активную вкладку =====
function sendMessageToActiveTab(message) {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs.length === 0) return;
    chrome.tabs.sendMessage(tabs[0].id, message);
  });
}