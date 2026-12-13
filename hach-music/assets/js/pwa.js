(() => {
  let installPrompt = null;
  const installButtons = Array.from(document.querySelectorAll('[data-install-app]'));
  const installGuidance = document.getElementById('install-guidance');
  const installGuidanceText = document.getElementById('install-guidance-text');
  const guidanceClose = document.getElementById('install-guidance-close');
  const isAppleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  const isInstalled = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  function showInstallButtons(show) {
    installButtons.forEach((button) => {
      button.hidden = !show;
    });
  }

  function showInstallGuidance() {
    if (isAppleMobile) {
      installGuidanceText.textContent = 'In Safari, tap Share, then choose “Add to Home Screen”.';
    } else {
      installGuidanceText.textContent = 'Open this page in a supported browser over HTTPS, then use its Install app or Add to Home Screen option.';
    }
    installGuidance.hidden = false;
  }

  async function installApp() {
    if (!installPrompt) {
      showInstallGuidance();
      return;
    }

    const prompt = installPrompt;
    installPrompt = null;
    showInstallButtons(false);
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === 'dismissed') showInstallButtons(true);
    } catch (error) {
      console.error('HACH MUSIC install prompt failed:', error);
      showInstallButtons(true);
    }
  }

  installButtons.forEach((button) => {
    button.addEventListener('click', installApp);
  });
  guidanceClose.addEventListener('click', () => {
    installGuidance.hidden = true;
  });

  if (!isInstalled && isAppleMobile) showInstallButtons(true);
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event;
    showInstallButtons(true);
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    showInstallButtons(false);
    installGuidance.hidden = true;
  });

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js').catch((error) => {
        console.error('HACH MUSIC service worker registration failed:', error);
      });
    });
  }
})();
