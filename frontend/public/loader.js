(function () {
  'use strict';

  var cfg = window.SkillSupport || {};
  var apiKey = cfg.org;
  var color = cfg.color || '#C8FF00';
  var position = cfg.position || 'bottom-right';
  // Custom icon path from DashboardLayout (falls back to sparkle)
  var customIconPath = cfg._iconPath || '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/>';

  if (!apiKey) {
    console.warn('[SkillSupport] window.SkillSupport.org (api_key) is required.');
    return;
  }

  var origin = (function () {
    var s = document.currentScript;
    if (s && s.src) {
      try {
        var u = new URL(s.src);
        return u.origin;
      } catch (e) {}
    }
    return window.location.origin;
  })();

  // Append preview=true if the loader is being used in the dashboard preview
  var isDashboard = window.location.pathname.includes('/dashboard/integrations');
  var iframeUrl = origin + '/embed/chat/' + encodeURIComponent(apiKey) + (isDashboard ? '?preview=true' : '');
  
  var isOpen = false;
  var isModalOpen = false;

  // -------------------------------------------------------------------------
  // Create the floating bubble button
  // -------------------------------------------------------------------------
  var bubble = document.createElement('div');
  bubble.id = 'ss-bubble';

  var bubbleStyle = [
    'position: fixed',
    position === 'bottom-left' ? 'left: 24px' : 'right: 24px',
    'bottom: 24px',
    'width: 56px',
    'height: 56px',
    'border-radius: 50%',
    'background: ' + color,
    'box-shadow: 0 4px 24px rgba(0,0,0,0.30)',
    'cursor: pointer',
    'z-index: 2147483646',
    'display: flex',
    'align-items: center',
    'justify-content: center',
    'transition: transform 0.2s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 0.2s ease',
    'border: none',
    'outline: none',
    'user-select: none',
  ].join(';');
  bubble.setAttribute('style', bubbleStyle);

  // Icons — sparkleIcon uses the user's selected icon; closeIcon is always an X
  var sparkleIcon = '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + customIconPath + '</svg>';
  var closeIcon = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';

  bubble.innerHTML = sparkleIcon;

  bubble.addEventListener('mouseover', function () { bubble.style.transform = 'scale(1.08)'; });
  bubble.addEventListener('mouseout', function () { bubble.style.transform = 'scale(1)'; });

  // -------------------------------------------------------------------------
  // Create the iframe container
  // -------------------------------------------------------------------------
  var container = document.createElement('div');
  container.id = 'ss-widget-container';

  // -------------------------------------------------------------------------
  // Backdrop for modal fullscreen (FAQ-style)
  // -------------------------------------------------------------------------
  var backdrop = document.createElement('div');
  backdrop.id = 'ss-widget-backdrop';
  backdrop.setAttribute(
    'style',
    [
      'position: fixed',
      'inset: 0',
      'z-index: 2147483645',
      'background: rgba(0,0,0,0.80)',
      'backdrop-filter: blur(8px)',
      'opacity: 0',
      'pointer-events: none',
      'transition: opacity 0.25s ease',
    ].join(';')
  );

  var baseContainerStyle = [
    'position: fixed',
    'z-index: 2147483647',
    'overflow: hidden',
    'opacity: 0',
    'pointer-events: none',
    'transition: opacity 0.25s ease, transform 0.25s cubic-bezier(0.4, 0, 0.2, 1), width 0.3s ease, height 0.3s ease, bottom 0.3s ease, right 0.3s ease, left 0.3s ease, border-radius 0.3s ease',
    'border: 1px solid rgba(255,255,255,0.08)',
    'box-shadow: 0 12px 48px rgba(0,0,0,0.4)',
  ].join(';');
  
  function updateContainerStyle() {
    if (isModalOpen) {
      container.style.top = '50%';
      container.style.left = '50%';
      container.style.right = 'auto';
      container.style.bottom = 'auto';
      container.style.width = 'min(1100px, calc(100vw - 32px))';
      container.style.height = 'min(900px, calc(100vh - 32px))';
      container.style.maxHeight = 'calc(100vh - 32px)';
      container.style.borderRadius = '24px';
      container.style.transform = isOpen ? 'translate(-50%, -50%) scale(1)' : 'translate(-50%, -50%) scale(0.95)';
    } else {
      container.style.top = 'auto';
      container.style.bottom = '96px';
      container.style.left = position === 'bottom-left' ? '24px' : 'auto';
      container.style.right = position === 'bottom-right' ? '24px' : 'auto';
      container.style.width = '380px';
      container.style.height = '600px';
      container.style.maxHeight = 'calc(100vh - 120px)';
      container.style.borderRadius = '16px';
      container.style.transform = isOpen ? 'translateY(0) scale(1)' : 'translateY(20px) scale(0.95)';
    }
  }

  function updateBackdropStyle() {
    if (isOpen && isModalOpen) {
      backdrop.style.opacity = '1';
      backdrop.style.pointerEvents = 'auto';
    } else {
      backdrop.style.opacity = '0';
      backdrop.style.pointerEvents = 'none';
    }
  }

  function notifyIframe(state) {
    try {
      if (iframe && iframe.contentWindow) {
        iframe.contentWindow.postMessage(state, origin);
      }
    } catch (e) {}
  }

  container.setAttribute('style', baseContainerStyle);
  updateContainerStyle();

  var iframe = document.createElement('iframe');
  iframe.src = iframeUrl;
  iframe.setAttribute('style', 'width:100%;height:100%;border:none;display:block;');
  iframe.setAttribute('allow', 'microphone');
  iframe.setAttribute('title', 'Support Chat');

  container.appendChild(iframe);

  // -------------------------------------------------------------------------
  // Toggle logic
  // -------------------------------------------------------------------------
  function open() {
    isOpen = true;
    container.style.opacity = '1';
    container.style.pointerEvents = 'auto';
    updateContainerStyle();
    updateBackdropStyle();
    bubble.innerHTML = closeIcon;
  }

  function close() {
    isOpen = false;
    isModalOpen = false; // Reset modal on close
    updateContainerStyle();
    updateBackdropStyle();
    notifyIframe('ss-fullscreen-close');
    container.style.opacity = '0';
    container.style.pointerEvents = 'none';
    bubble.innerHTML = sparkleIcon;
  }

  function toggle() { if (isOpen) { close(); } else { open(); } }
  bubble.addEventListener('click', toggle);

  // Clicking backdrop closes modal fullscreen (but keeps widget open)
  backdrop.addEventListener('click', function () {
    if (!isOpen || !isModalOpen) return;
    isModalOpen = false;
    updateContainerStyle();
    updateBackdropStyle();
    notifyIframe('ss-fullscreen-close');
  });

  // Listen for messages from the iframe (e.g. to maximize)
  window.addEventListener('message', function(event) {
    if (event.origin !== origin) return;
    if (event.data === 'ss-maximize') {
      if (!isOpen) open();
      isModalOpen = true;
      updateContainerStyle();
      updateBackdropStyle();
      notifyIframe('ss-fullscreen-open');
    } else if (event.data === 'ss-minimize') {
      isModalOpen = false;
      updateContainerStyle();
      updateBackdropStyle();
      notifyIframe('ss-fullscreen-close');
    }
  });

  document.body.appendChild(backdrop);
  document.body.appendChild(container);
  document.body.appendChild(bubble);

  window.SkillSupport.open = open;
  window.SkillSupport.close = close;
  window.SkillSupport.toggle = toggle;
})();
