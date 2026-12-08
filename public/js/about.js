(function () {
  const { getSettings, getMedia, cloudinaryUrl, cloudinarySrcset, getLocalized, setBusy, attachImgReveal } = window.BrickApi;

  async function init() {
    const aboutTextEl = document.getElementById('about-page-story');
    if (!aboutTextEl) return;

    const kilnWrapEl = document.getElementById('about-media-kiln');
    const loadWrapEl = document.getElementById('about-media-loading');

    try {
      const [settings, mediaData] = await Promise.all([getSettings(), getMedia('all')]);
      const renderStory = () => {
        aboutTextEl.textContent = getLocalized(settings, 'aboutText', 'aboutText_ur');
      };
      renderStory();
      window.addEventListener('brick:langchange', renderStory);

      const kilnImgEl = document.getElementById('about-img-kiln');
      const loadImgEl = document.getElementById('about-img-loading');
      const items = mediaData.media || [];

      const kilnPhoto = items.find((m) => m.category === 'kiln' && m.resourceType === 'image');
      const truckPhoto = items.find((m) => m.category === 'trucks' && m.resourceType === 'image')
        || items.find((m) => m.category === 'loading' && m.resourceType === 'image');

      if (kilnImgEl && kilnPhoto) {
        kilnImgEl.src = cloudinaryUrl(kilnPhoto.publicId, { w: 800 }) || kilnPhoto.url;
        const srcset = cloudinarySrcset(kilnPhoto.publicId);
        if (srcset) kilnImgEl.srcset = srcset;
        attachImgReveal(kilnWrapEl, kilnImgEl);
      } else if (kilnWrapEl) {
        kilnWrapEl.classList.remove('is-img-loading');
      }
      setBusy(kilnWrapEl, false);

      if (loadImgEl && truckPhoto) {
        loadImgEl.src = cloudinaryUrl(truckPhoto.publicId, { w: 800 }) || truckPhoto.url;
        const srcset = cloudinarySrcset(truckPhoto.publicId);
        if (srcset) loadImgEl.srcset = srcset;
        attachImgReveal(loadWrapEl, loadImgEl);
      } else if (loadWrapEl) {
        loadWrapEl.classList.remove('is-img-loading');
      }
      setBusy(loadWrapEl, false);
    } catch (err) {
      console.error('About page load error:', err.message);
      [kilnWrapEl, loadWrapEl].forEach((wrap) => {
        if (wrap) {
          wrap.classList.remove('is-img-loading');
          setBusy(wrap, false);
        }
      });
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
