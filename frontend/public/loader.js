(function () {
  'use strict';

  var cfg = window.SkillSupport || {};
  var apiKey = cfg.org;
  
  if (!apiKey) {
    console.warn('[SkillSupport] window.SkillSupport.org (api_key) is required.');
    return;
  }

  // 1. Determine Backend URL
  // We prioritize a provided backendUrl, otherwise we try to infer it from the script source
  // or fallback to the origin of the script.
  var scriptTag = document.currentScript;
  var scriptOrigin = '';
  if (scriptTag && scriptTag.src) {
    try {
      scriptOrigin = new URL(scriptTag.src).origin;
    } catch (e) {}
  }
  
  var frontendUrl = scriptOrigin || window.location.origin;
  // If backendUrl is not provided, we assume it's on the same domain but usually on port 8000 in dev
  // or a /api proxy in prod. For reliability, we'll try to use the one from the script tag if provided.
  var backendUrl = cfg.backendUrl || frontendUrl.replace(':8080', ':8000');

  // 2. Default Config (used while loading or as fallback)
  var color = cfg.color || '#C8FF00';
  var position = cfg.position || 'bottom-right';
  var bubbleIconId = cfg.bubbleIcon || 'sparkle';
  
  var icons = {
    sparkle: '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/>',
    message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>',
    headset: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>',
    zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>'
  };

  function getIconSvg(id) {
    var path = icons[id] || icons.sparkle;
    return '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>';
  }

  var closeIcon = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';

  // -------------------------------------------------------------------------
  // Create elements (initially hidden or with defaults)
  // -------------------------------------------------------------------------
  var bubble = document.createElement('div');
  bubble.id = 'ss-bubble';
  
  var container = document.createElement('div');
  container.id = 'ss-widget-container';
  
  var backdrop = document.createElement('div');
  backdrop.id = 'ss-widget-backdrop';
  
  var iframe = document.createElement('iframe');
  iframe.setAttribute('allow', 'microphone');
  iframe.setAttribute('title', 'Support Chat');
  iframe.style.cssText = 'width:100%;height:100%;border:none;display:block;';

  var isOpen = false;
  var isModalOpen = false;

  // -------------------------------------------------------------------------
  // Main Init — Fetch config and then show the bubble
  // -------------------------------------------------------------------------
  async function init() {
    // Show with defaults first to avoid flicker
    applyStyles();
    setupIframe();

    try {
      const res = await fetch(backendUrl + '/api/public/widget-config/' + apiKey);
      if (res.ok) {
        const remote = await res.json();
        color = remote.primary_color || color;
        position = remote.position || position;
        bubbleIconId = remote.bubble_icon || bubbleIconId;
        // Re-apply with remote config
        applyStyles();
      }
    } catch (e) {
      console.warn('[SkillSupport] Failed to fetch remote config, using defaults.');
    }
  }

  function applyStyles() {
    // Bubble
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
      'transition: transform 0.2s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 0.2s ease, opacity 0.4s ease, background 0.4s ease',
      'border: none',
      'outline: none',
      'user-select: none',
      'opacity: 1',
    ].join(';');
    bubble.setAttribute('style', bubbleStyle);
    bubble.innerHTML = getIconSvg(bubbleIconId);

    // Backdrop
    backdrop.setAttribute('style', [
      'position: fixed', 'inset: 0', 'z-index: 2147483645',
      'background: rgba(0,0,0,0.80)', 'backdrop-filter: blur(8px)',
      'opacity: 0', 'pointer-events: none', 'transition: opacity 0.25s ease',
    ].join(';'));

    // Container
    container.setAttribute('style', [
      'position: fixed', 'z-index: 2147483647', 'overflow: hidden',
      'opacity: 0', 'pointer-events: none',
      'transition: opacity 0.25s ease, transform 0.25s cubic-bezier(0.4, 0, 0.2, 1), width 0.3s ease, height 0.3s ease, bottom 0.3s ease, right 0.3s ease, left 0.3s ease, border-radius 0.3s ease',
      'border: 1px solid rgba(255,255,255,0.08)', 'box-shadow: 0 12px 48px rgba(0,0,0,0.4)',
    ].join(';'));

    updateContainerLayout();
  }

  function updateContainerLayout() {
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

  function setupIframe() {
    var isDashboard = window.location.pathname.includes('/dashboard/integrations');
    var theme = cfg.theme || 'dark';
    iframe.src = frontendUrl + '/embed/chat/' + encodeURIComponent(apiKey) + 
      '?theme=' + encodeURIComponent(theme) + 
      (isDashboard ? '&preview=true' : '');
    container.appendChild(iframe);
  }

  // -------------------------------------------------------------------------
  // Interaction logic
  // -------------------------------------------------------------------------
  function open() {
    isOpen = true;
    container.style.opacity = '1';
    container.style.pointerEvents = 'auto';
    updateContainerLayout();
    if (isModalOpen) {
      backdrop.style.opacity = '1';
      backdrop.style.pointerEvents = 'auto';
    }
    bubble.innerHTML = closeIcon;
  }

  function close() {
    isOpen = false;
    isModalOpen = false;
    updateContainerLayout();
    backdrop.style.opacity = '0';
    backdrop.style.pointerEvents = 'none';
    container.style.opacity = '0';
    container.style.pointerEvents = 'none';
    bubble.innerHTML = getIconSvg(bubbleIconId);
    notifyIframe('ss-fullscreen-close');
  }

  function notifyIframe(msg) {
    try { if (iframe.contentWindow) iframe.contentWindow.postMessage(msg, frontendUrl); } catch (e) {}
  }

  bubble.addEventListener('click', function() { if (isOpen) close(); else open(); });
  bubble.addEventListener('mouseover', function () { bubble.style.transform = 'scale(1.08)'; });
  bubble.addEventListener('mouseout', function () { bubble.style.transform = 'scale(1)'; });
  backdrop.addEventListener('click', function () { if (isOpen && isModalOpen) { isModalOpen = false; updateContainerLayout(); backdrop.style.opacity = '0'; backdrop.style.pointerEvents = 'none'; notifyIframe('ss-fullscreen-close'); } });

  window.addEventListener('message', function(event) {
    if (event.origin !== frontendUrl) return;
    if (event.data === 'ss-maximize') {
      if (!isOpen) open();
      isModalOpen = true;
      updateContainerLayout();
      backdrop.style.opacity = '1';
      backdrop.style.pointerEvents = 'auto';
      notifyIframe('ss-fullscreen-open');
    } else if (event.data === 'ss-minimize') {
      isModalOpen = false;
      updateContainerLayout();
      backdrop.style.opacity = '0';
      backdrop.style.pointerEvents = 'none';
      notifyIframe('ss-fullscreen-close');
    }
  });

  document.body.appendChild(backdrop);
  document.body.appendChild(container);
  document.body.appendChild(bubble);

  init();

  window.SkillSupport.open = open;
  window.SkillSupport.close = close;
  window.SkillSupport.toggle = function() { if (isOpen) close(); else open(); };
})();
