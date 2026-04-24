(function () {
  'use strict';

  var cfg = window.SkillFAQ || {};
  var apiKey = cfg.org;
  var containerSelector = cfg.container || '#skill-faq-root';
  
  if (!apiKey) {
    console.warn('[SkillSupport] window.SkillFAQ.org (api_key) is required.');
    return;
  }

  var scriptTag = document.currentScript;
  var scriptOrigin = '';
  if (scriptTag && scriptTag.src) {
    try { scriptOrigin = new URL(scriptTag.src).origin; } catch (e) {}
  }
  
  var frontendUrl = scriptOrigin || window.location.origin;
  var backendUrl = cfg.backendUrl || frontendUrl.replace(':8080', ':8000');

  async function init() {
    const root = document.querySelector(containerSelector);
    if (!root) {
      console.warn('[SkillSupport] FAQ container not found:', containerSelector);
      return;
    }

    try {
      const res = await fetch(backendUrl + '/api/public/faqs/' + apiKey);
      if (!res.ok) throw new Error('Failed to fetch FAQs');
      const data = await res.json();
      render(root, data);
    } catch (e) {
      console.error('[SkillSupport] FAQ initialization failed:', e);
    }
  }

  function render(root, data) {
    const faqs = data.faqs || [];
    const accentColor = data.accent_color || '#C8FF00';
    const companyName = data.company_name || 'Us';
    const theme = cfg.theme || 'dark'; // 'light' or 'dark'
    
    const isDark = theme === 'dark';
    const textColor = isDark ? '#F5F5F5' : '#1A1A1A';
    const subTextColor = isDark ? '#666' : '#555';
    const itemBorder = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)';

    // Inject Styles
    const styleId = 'ss-faq-styles';
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style');
      style.id = styleId;
      style.textContent = `
        @keyframes ssFadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .ss-faq-section { background: transparent; color: ${textColor}; font-family: 'DM Sans', 'Inter', sans-serif; padding: 40px 0; width: 100%; opacity: 0; animation: ssFadeIn 0.6s ease forwards; }
        .ss-faq-container { max-width: 820px; margin: 0 auto; padding: 0 24px; }
        .ss-faq-header { text-align: center; margin-bottom: 48px; }
        .ss-faq-badge { display: inline-flex; align-items: center; gap: 8px; background: ${accentColor}18; border: 1px solid ${accentColor}40; border-radius: 100px; padding: 6px 16px; font-size: 12px; font-weight: 600; color: ${accentColor}; letter-spacing: 0.06em; text-transform: uppercase; margin-bottom: 16px; }
        .ss-faq-title { font-size: clamp(24px, 4vw, 36px); font-weight: 800; color: ${textColor}; margin: 0 0 12px; line-height: 1.2; }
        .ss-faq-subtitle { font-size: 15px; color: ${subTextColor}; max-width: 440px; margin: 0 auto; }
        .ss-faq-list { display: flex; flex-direction: column; gap: 12px; margin-top: 32px; }
        .ss-faq-item { background: transparent; border: 1px solid transparent; border-bottom: 1px solid ${itemBorder}; border-radius: 12px; overflow: hidden; transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1); }
        .ss-faq-item:last-child { border-bottom: 1px solid ${itemBorder}; }
        .ss-faq-item.open { background: ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)'}; border: 1px solid ${accentColor}; border-bottom-color: ${accentColor}; box-shadow: 0 8px 30px rgba(0,0,0,${isDark ? '0.4' : '0.06'}); transform: translateY(-2px); }
        .ss-faq-trigger { width: 100%; padding: 20px; display: flex; align-items: center; justify-content: space-between; gap: 16px; background: transparent; border: none; cursor: pointer; text-align: left; color: ${textColor}; }
        .ss-faq-q-wrapper { display: flex; align-items: center; gap: 12px; flex: 1; min-width: 0; }
        .ss-faq-number { min-width: 24px; height: 24px; border-radius: 50%; background: ${isDark ? 'rgba(255,255,255,0.05)' : '#EEE'}; color: ${isDark ? '#555' : '#999'}; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; flex-shrink: 0; transition: all 0.25s; }
        .ss-faq-item.open .ss-faq-number { background: ${accentColor}; color: #000; }
        .ss-faq-question { font-size: 15px; font-weight: 600; color: ${isDark ? '#DDD' : '#333'}; transition: color 0.25s; }
        .ss-faq-item.open .ss-faq-question { color: ${isDark ? '#FFF' : '#000'}; }
        .ss-faq-chevron { transition: transform 0.25s; flex-shrink: 0; color: ${subTextColor}; }
        .ss-faq-item.open .ss-faq-chevron { transform: rotate(180deg); color: ${accentColor}; }
        .ss-faq-answer-wrapper { max-height: 0; overflow: hidden; transition: max-height 0.35s cubic-bezier(0.4,0,0.2,1); }
        .ss-faq-answer { padding: 0 20px 24px 56px; font-size: 15px; color: ${isDark ? '#999' : '#666'}; line-height: 1.6; margin: 0; }
        .ss-faq-category { display: inline-block; margin-top: 12px; font-size: 10px; color: ${accentColor}; background: ${accentColor}14; border: 1px solid ${accentColor}30; border-radius: 100px; padding: 2px 8px; font-weight: 600; }
      `;
      document.head.appendChild(style);
    }

    const html = `
      <section class="ss-faq-section">
        <div class="ss-faq-container">
          <div class="ss-faq-header">
            <div class="ss-faq-badge">FAQ</div>
            <h2 class="ss-faq-title">Frequently Asked Questions</h2>
            <p class="ss-faq-subtitle">Everything you need to know about ${companyName}. Can't find the answer? Contact our support team.</p>
          </div>
          <div class="ss-faq-list">
            ${faqs.map((faq, i) => `
              <div class="ss-faq-item" data-id="${faq.id}">
                <button class="ss-faq-trigger">
                  <div class="ss-faq-q-wrapper">
                    <span class="ss-faq-number">${String(i + 1).padStart(2, '0')}</span>
                    <span class="ss-faq-question">${faq.question}</span>
                  </div>
                  <svg class="ss-faq-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                </button>
                <div class="ss-faq-answer-wrapper">
                  <div class="ss-faq-answer">
                    ${faq.answer}
                    <br/>
                    <span class="ss-faq-category">${faq.category}</span>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </section>
    `;

    root.innerHTML = html;

    // Attach Listeners
    root.querySelectorAll('.ss-faq-trigger').forEach(btn => {
      btn.addEventListener('click', () => {
        const item = btn.closest('.ss-faq-item');
        const isOpen = item.classList.contains('open');
        
        // Close others
        root.querySelectorAll('.ss-faq-item').forEach(el => {
          el.classList.remove('open');
          el.querySelector('.ss-faq-answer-wrapper').style.maxHeight = '0';
        });

        if (!isOpen) {
          item.classList.add('open');
          const wrapper = item.querySelector('.ss-faq-answer-wrapper');
          wrapper.style.maxHeight = wrapper.scrollHeight + 'px';
        }
      });
    });
  }

  // Expose a refresh method so people can toggle themes dynamically
  cfg.refresh = function() {
    var root = document.querySelector(cfg.container || '#skill-faq-root');
    if (root) root.innerHTML = '';
    init();
  };

  if (document.readyState === 'complete') {
    init();
  } else {
    window.addEventListener('load', init);
  }
})();
