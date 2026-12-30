/**
 * Minimal progressive-enhancement client script for SignToScale.
 * Zero framework runtime, zero inline script dependency (CSP script-src 'self').
 */

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { REVIEW_FORM } from '../content/site';
import { trackEvent } from '../lib/analytics';
import {
  sanitizeCampaignSource,
  validateEmail,
  validateFirstName,
  validateProfileOrUrl,
  type FieldErrorKey,
} from '../lib/validation';

function generateSubmissionKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `sub_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return `sub_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

let activeLenis: Lenis | null = null;

function getSectionOffset(targetId: string): number {
  if (targetId === 'founders') return 0;
  const header = document.querySelector<HTMLElement>('[data-site-header]');
  const h = header?.getBoundingClientRect().height ?? 68;
  return -(Math.round(h) + 8);
}

function scrollToSectionClean(target: HTMLElement, targetId: string, instant = false): void {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const offset = getSectionOffset(targetId);
  if (activeLenis && !prefersReduced && !instant) {
    activeLenis.scrollTo(target, { offset, duration: 0.9 });
  } else {
    const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY + offset);
    window.scrollTo({ top, behavior: prefersReduced || instant ? 'auto' : 'smooth' });
  }
}

function stripUrlHash(): void {
  if (!window.location.hash || !history.replaceState) return;
  history.replaceState(null, '', window.location.pathname + window.location.search);
}

function initCleanSectionLinks(): void {
  const handleHash = (): void => {
    const incomingHash = window.location.hash.replace(/^#/, '');
    if (!incomingHash || incomingHash === 'main-content') return;
    const target = document.getElementById(incomingHash);
    if (target) {
      window.requestAnimationFrame(() => {
        scrollToSectionClean(target, incomingHash, true);
        stripUrlHash();
      });
    } else {
      stripUrlHash();
    }
  };

  // Handle incoming hash on initial load AND same-document hashchange (e.g. Back/Forward or URL edit).
  handleHash();
  window.addEventListener('hashchange', handleHash);

  document.addEventListener('click', (event) => {
    const anchor = (event.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href]');
    if (!anchor) return;
    if (anchor.hasAttribute('data-review-cta')) return;
    if (anchor.target && anchor.target !== '_self') return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const rawHref = anchor.getAttribute('href') ?? '';
    let targetId = '';

    if (rawHref.startsWith('#') && rawHref.length > 1) {
      targetId = rawHref.slice(1);
    } else if (
      rawHref.startsWith('/#') &&
      rawHref.length > 2 &&
      (window.location.pathname === '/' || window.location.pathname === '')
    ) {
      targetId = rawHref.slice(2);
    } else {
      return;
    }

    if (targetId === 'main-content') return;

    const target = document.getElementById(targetId);
    if (!target) return;

    event.preventDefault();
    scrollToSectionClean(target, targetId);
    stripUrlHash();
  });
}

function initCtaFocusHandoff(): void {
  const ctas = document.querySelectorAll<HTMLAnchorElement>('a[data-review-cta]');
  const reviewHeading = document.getElementById('review-heading');

  for (const link of ctas) {
    link.addEventListener('click', (event) => {
      const placementRaw = link.dataset.reviewCta ?? 'other';
      const placement =
        placementRaw === 'header' || placementRaw === 'hero' || placementRaw === 'closing'
          ? placementRaw
          : 'other';
      trackEvent('review_cta_click', { placement });

      if (!reviewHeading) return;
      const reviewSection = document.getElementById('review');
      if (!reviewSection) return;

      event.preventDefault();
      scrollToSectionClean(reviewSection, 'review');
      stripUrlHash();
      // Move focus to heading cleanly after triggering scroll.
      reviewHeading.focus({ preventScroll: true });
    });
  }
}

function initInteractiveExample(): void {
  const container = document.querySelector<HTMLElement>('[data-example]');
  if (!container) return;

  const toggleGroup = container.querySelector<HTMLElement>('[data-example-toggle]');
  const buttons = Array.from(
    container.querySelectorAll<HTMLButtonElement>('[data-example-path]'),
  );
  const panels = Array.from(
    container.querySelectorAll<HTMLElement>('[data-example-panel]'),
  );
  const liveRegion = container.querySelector<HTMLElement>('[data-example-live]');

  if (!toggleGroup || buttons.length < 2 || panels.length < 2) return;

  container.classList.add('is-enhanced');
  toggleGroup.hidden = false;

  const selectPath = (pathId: string, announce: boolean): void => {
    const activeIndex = buttons.findIndex((b) => b.dataset.examplePath === pathId);
    if (activeIndex !== -1) {
      toggleGroup.dataset.activeIndex = String(activeIndex);
    }
    for (const btn of buttons) {
      const active = btn.dataset.examplePath === pathId;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    for (const panel of panels) {
      const active = panel.dataset.examplePanel === pathId;
      panel.hidden = !active;
      if (active && announce) {
        panel.classList.remove('is-switching');
        void panel.offsetWidth;
        panel.classList.add('is-switching');
        if (liveRegion) {
          liveRegion.textContent = panel.dataset.announcement ?? '';
        }
      }
    }
    if (announce && (pathId === 'one-to-one' || pathId === 'paid-programme')) {
      trackEvent('example_path_select', { path: pathId });
    }
  };

  // Default to 1:1 path on initial load without speaking immediately.
  selectPath('one-to-one', false);

  for (const btn of buttons) {
    btn.addEventListener('click', () => {
      const target = btn.dataset.examplePath;
      if (target) selectPath(target, true);
    });

    btn.addEventListener('keydown', (event) => {
      const currentIndex = buttons.indexOf(btn);
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        event.preventDefault();
        const next = buttons[(currentIndex + 1) % buttons.length];
        if (next?.dataset.examplePath) {
          next.focus();
          selectPath(next.dataset.examplePath, true);
        }
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault();
        const prev = buttons[(currentIndex - 1 + buttons.length) % buttons.length];
        if (prev?.dataset.examplePath) {
          prev.focus();
          selectPath(prev.dataset.examplePath, true);
        }
      } else if (event.key === 'Home') {
        event.preventDefault();
        const first = buttons[0];
        if (first?.dataset.examplePath) {
          first.focus();
          selectPath(first.dataset.examplePath, true);
        }
      } else if (event.key === 'End') {
        event.preventDefault();
        const last = buttons[buttons.length - 1];
        if (last?.dataset.examplePath) {
          last.focus();
          selectPath(last.dataset.examplePath, true);
        }
      }
    });
  }
}

function initOptionalWalkthrough(): void {
  const trigger = document.querySelector<HTMLButtonElement>('[data-walkthrough-trigger]');
  const container = document.querySelector<HTMLElement>('[data-walkthrough-container]');
  if (!trigger || !container) return;

  const videoUrl = trigger.dataset.videoUrl ?? '';
  const posterUrl = trigger.dataset.posterUrl ?? '';
  const captionsUrl = trigger.dataset.captionsUrl ?? '';
  if (!videoUrl || !posterUrl || !captionsUrl) return;

  trigger.addEventListener('click', () => {
    const isHidden = container.hidden;
    if (!isHidden) {
      container.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      return;
    }

    if (!container.querySelector('video')) {
      const video = document.createElement('video');
      video.controls = true;
      video.preload = 'metadata';
      video.poster = posterUrl;
      video.src = videoUrl;
      video.style.width = '100%';
      video.style.borderRadius = '10px';
      const track = document.createElement('track');
      track.kind = 'captions';
      track.srclang = 'en';
      track.label = 'English';
      track.src = captionsUrl;
      track.default = true;
      video.appendChild(track);
      container.prepend(video);
    }

    container.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
  });
}

function initCaseDisclosureTracking(): void {
  const details = document.querySelector<HTMLDetailsElement>('[data-case-disclosure]');
  if (!details) return;
  details.addEventListener('toggle', () => {
    trackEvent('case_expand', { state: details.open ? 'open' : 'closed' });
  });
}

function initReviewForm(): void {
  const form = document.querySelector<HTMLFormElement>('[data-review-form]');
  if (!form) return;

  const firstNameInput = form.querySelector<HTMLInputElement>('#first_name');
  const emailInput = form.querySelector<HTMLInputElement>('#email');
  const profileInput = form.querySelector<HTMLInputElement>('#profile_or_url');
  const stuckSelect = form.querySelector<HTMLSelectElement>('#stuck_reason');
  const campaignInput = form.querySelector<HTMLInputElement>('#campaign_source');
  const submissionKeyInput = form.querySelector<HTMLInputElement>('#submission_key');
  const honeypotInput = form.querySelector<HTMLInputElement>('#website');
  const submitBtn = form.querySelector<HTMLButtonElement>('[data-submit-btn]');
  const alertBox = form.querySelector<HTMLElement>('[data-form-alert]');
  const alertText = form.querySelector<HTMLElement>('[data-form-alert-text]');
  const successBox = document.getElementById('review-success');
  const successHeading = document.getElementById('review-success-heading');
  const calendarBlock = document.getElementById('review-calendar');
  const calendarLink = document.getElementById('review-calendar-link') as HTMLAnchorElement | null;

  if (!firstNameInput || !emailInput || !profileInput || !submitBtn || !alertBox || !alertText) {
    return;
  }

  // Safely read optional allowlisted ?src=... campaign parameter.
  if (campaignInput) {
    const params = new URLSearchParams(window.location.search);
    const safeSrc = sanitizeCampaignSource(params.get('src') ?? params.get('utm_source') ?? '');
    if (safeSrc) campaignInput.value = safeSrc;
  }

  let hasTrackedStart = false;
  const markStarted = (): void => {
    if (hasTrackedStart) return;
    hasTrackedStart = true;
    trackEvent('review_start', {});
  };

  // Submission key persistence: reuse key on retry/timeout for identical values,
  // issue a fresh key whenever form values change.
  let currentSubmissionKey = submissionKeyInput?.value || generateSubmissionKey();
  let lastPayloadSignature = '';
  let isSubmitting = false;

  const getSignature = (): string =>
    [
      firstNameInput.value.trim(),
      emailInput.value.trim().toLowerCase(),
      profileInput.value.trim(),
      stuckSelect?.value ?? '',
    ].join('|');

  const syncSubmissionKey = (): string => {
    const sig = getSignature();
    if (lastPayloadSignature && sig !== lastPayloadSignature) {
      currentSubmissionKey = generateSubmissionKey();
    }
    lastPayloadSignature = sig;
    if (submissionKeyInput) {
      submissionKeyInput.value = currentSubmissionKey;
    }
    return currentSubmissionKey;
  };

  if (submissionKeyInput && !submissionKeyInput.value) {
    submissionKeyInput.value = currentSubmissionKey;
  }

  const fieldMap: Record<
    FieldErrorKey,
    { input: HTMLInputElement; errorEl: HTMLElement | null; validate: (v: string) => string | null }
  > = {
    firstName: {
      input: firstNameInput,
      errorEl: document.getElementById('first_name_err'),
      validate: validateFirstName,
    },
    email: {
      input: emailInput,
      errorEl: document.getElementById('email_err'),
      validate: validateEmail,
    },
    profileOrUrl: {
      input: profileInput,
      errorEl: document.getElementById('profile_or_url_err'),
      validate: validateProfileOrUrl,
    },
  };

  const setFieldError = (key: FieldErrorKey, message: string | null): void => {
    const { input, errorEl } = fieldMap[key];
    if (message) {
      input.setAttribute('aria-invalid', 'true');
      if (errorEl) {
        const msgSpan = errorEl.querySelector<HTMLElement>('[data-err-text]');
        if (msgSpan) msgSpan.textContent = message;
        errorEl.hidden = false;
      }
    } else {
      input.removeAttribute('aria-invalid');
      if (errorEl) {
        const msgSpan = errorEl.querySelector<HTMLElement>('[data-err-text]');
        if (msgSpan) msgSpan.textContent = '';
        errorEl.hidden = true;
      }
    }
  };

  const hideAlert = (): void => {
    alertBox.hidden = true;
    alertText.textContent = '';
  };

  const showAlert = (message: string): void => {
    alertText.textContent = message;
    alertBox.hidden = false;
  };

  // Validate on blur (only after user edits), clear immediately on input once fixed.
  const touched = new Set<FieldErrorKey>();

  (Object.keys(fieldMap) as FieldErrorKey[]).forEach((key) => {
    const { input, validate } = fieldMap[key];
    input.addEventListener('focus', markStarted, { once: true });
    input.addEventListener('input', () => {
      markStarted();
      if (input.getAttribute('aria-invalid') === 'true') {
        const err = validate(input.value);
        if (!err) setFieldError(key, null);
      }
    });
    input.addEventListener('blur', () => {
      if (input.value.trim().length > 0) {
        touched.add(key);
        setFieldError(key, validate(input.value));
      } else if (touched.has(key)) {
        setFieldError(key, validate(input.value));
      }
    });
  });

  if (stuckSelect) {
    stuckSelect.addEventListener('change', markStarted, { once: true });
  }

  if (calendarLink) {
    calendarLink.addEventListener('click', () => {
      trackEvent('calendar_open', {});
    });
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    hideAlert();
    const order: FieldErrorKey[] = ['firstName', 'email', 'profileOrUrl'];
    let firstInvalid: HTMLInputElement | null = null;

    for (const key of order) {
      touched.add(key);
      const { input, validate } = fieldMap[key];
      const err = validate(input.value);
      setFieldError(key, err);
      if (err && !firstInvalid) firstInvalid = input;
    }

    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    const submissionKey = syncSubmissionKey();
    isSubmitting = true;
    submitBtn.disabled = true;
    submitBtn.setAttribute('aria-busy', 'true');
    const submitLabelEl = submitBtn.querySelector<HTMLElement>('[data-submit-label]');
    const originalLabel = submitLabelEl?.textContent ?? REVIEW_FORM.submitLabel;
    if (submitLabelEl) submitLabelEl.textContent = REVIEW_FORM.savingLabel;
    else submitBtn.textContent = REVIEW_FORM.savingLabel;

    const showSuccess = (calUrl: string): void => {
      form.hidden = true;
      if (successBox) {
        if (calendarBlock && calendarLink && calUrl) {
          calendarLink.href = calUrl;
          calendarBlock.hidden = false;
        }
        successBox.hidden = false;
        successHeading?.focus();
      }
    };

    const isLocalHost =
      window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost';
    const externalEndpoint = (form.dataset.formEndpoint ?? '').trim();
    const useExternalEndpoint = !isLocalHost && /^https:\/\//.test(externalEndpoint);
    const defaultCalendarUrl = (form.dataset.calendarUrl ?? '').trim();

    // Silently succeed on bot honeypot hits when posting directly to an external inbox endpoint.
    if (useExternalEndpoint && (honeypotInput?.value ?? '').trim().length > 0) {
      showSuccess(defaultCalendarUrl);
      return;
    }

    try {
      if (useExternalEndpoint) {
        const isWeb3Forms = externalEndpoint.includes('api.web3forms.com');
        const firstName = firstNameInput.value.trim();
        const email = emailInput.value.trim();
        const profile = profileInput.value.trim();
        const selectedOption = stuckSelect?.options[stuckSelect.selectedIndex];
        const stuckLabel = stuckSelect?.value
          ? selectedOption?.textContent?.trim() || stuckSelect.value
          : 'Not specified';
        const web3FormsKey = (form.dataset.web3formsKey ?? '').trim();

        const body = isWeb3Forms
          ? {
              access_key: web3FormsKey,
              subject: `New SignToScale Funnel Audit Request from ${firstName}`,
              from_name: 'SignToScale Website',
              replyto: email,
              name: firstName,
              email,
              instagram_or_website: profile,
              biggest_bottleneck: stuckLabel,
              campaign_source: campaignInput?.value || 'direct',
              page_url: window.location.href,
            }
          : {
              first_name: firstName,
              email,
              profile_or_url: profile,
              stuck_reason: stuckSelect?.value ?? '',
              stuck_label: stuckLabel,
              campaign_source: campaignInput?.value ?? '',
              submission_key: submissionKey,
              page_url: window.location.href,
            };

        const response = await fetch(externalEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(body),
        });

        const payload = (await response.json().catch(() => null)) as
          | { ok?: boolean; success?: boolean | string; message?: string }
          | null;

        const isSucceeded = isWeb3Forms
          ? response.ok && payload?.success === true
          : response.ok && payload?.ok !== false && payload?.success !== false;

        if (isSucceeded) {
          trackEvent('review_saved', { duplicate: false });
          showSuccess(defaultCalendarUrl);
          return;
        }

        showAlert(REVIEW_FORM.errors.saveFailure);
        return;
      }

      const response = await fetch(form.action, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-Requested-With': 'fetch',
        },
        body: JSON.stringify({
          first_name: firstNameInput.value,
          email: emailInput.value,
          profile_or_url: profileInput.value,
          stuck_reason: stuckSelect?.value ?? '',
          campaign_source: campaignInput?.value ?? '',
          submission_key: submissionKey,
          website: honeypotInput?.value ?? '',
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | {
            ok?: boolean;
            duplicate?: boolean;
            message?: string;
            calendarUrl?: string;
            errors?: Partial<Record<FieldErrorKey, string>>;
          }
        | null;

      if (response.ok && payload?.ok) {
        if (!payload.duplicate) {
          trackEvent('review_saved', { duplicate: false });
        }
        showSuccess(payload.calendarUrl || defaultCalendarUrl);
        return;
      }

      if (response.status === 422 && payload?.errors) {
        let focusTarget: HTMLInputElement | null = null;
        for (const key of order) {
          const msg = payload.errors[key];
          if (msg) {
            setFieldError(key, msg);
            if (!focusTarget) focusTarget = fieldMap[key].input;
          }
        }
        if (focusTarget) focusTarget.focus();
        else showAlert(payload.message || REVIEW_FORM.errors.saveFailure);
        return;
      }

      if (response.status === 429) {
        showAlert(REVIEW_FORM.errors.rateLimit);
        return;
      }

      showAlert(REVIEW_FORM.errors.saveFailure);
    } catch {
      // Preserve entered values and submission key so retry is idempotent.
      showAlert(REVIEW_FORM.errors.saveFailure);
    } finally {
      if (!form.hidden) {
        isSubmitting = false;
        submitBtn.disabled = false;
        submitBtn.removeAttribute('aria-busy');
        if (submitLabelEl) submitLabelEl.textContent = originalLabel;
        else submitBtn.textContent = originalLabel;
      }
    }
  });
}

function initHeroVideo(): void {
  const video = document.querySelector<HTMLVideoElement>('[data-hero-video]');
  const controlsBar = document.querySelector<HTMLElement>('[data-video-controls]');
  const soundBtn = document.querySelector<HTMLButtonElement>('[data-video-sound]');
  const playBtn = document.querySelector<HTMLButtonElement>('[data-video-play]');
  const progressBar = document.querySelector<HTMLElement>('[data-video-progress-bar]');
  const progressFill = document.querySelector<HTMLElement>('[data-video-progress-fill]');
  if (!video || !controlsBar || !soundBtn || !playBtn) return;

  const iconMuted = soundBtn.querySelector<HTMLElement>('[data-icon-muted]');
  const iconUnmuted = soundBtn.querySelector<HTMLElement>('[data-icon-unmuted]');
  const soundLabel = soundBtn.querySelector<HTMLElement>('[data-sound-label]');

  const iconPause = playBtn.querySelector<HTMLElement>('[data-icon-pause]');
  const iconPlay = playBtn.querySelector<HTMLElement>('[data-icon-play]');
  const playLabel = playBtn.querySelector<HTMLElement>('[data-play-label]');

  // Never show the native browser controls / duration timestamps.
  video.controls = false;
  controlsBar.hidden = false;

  let rafId = 0;

  const updateProgress = (): void => {
    if (!progressFill || !progressBar) return;
    const duration = video.duration;
    const ratio =
      Number.isFinite(duration) && duration > 0
        ? Math.min(1, Math.max(0, video.currentTime / duration))
        : 0;
    progressFill.style.transform = `scaleX(${ratio})`;
    progressBar.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
  };

  const stopRaf = (): void => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const tick = (): void => {
    updateProgress();
    if (!video.paused && !video.ended) {
      rafId = window.requestAnimationFrame(tick);
    } else {
      rafId = 0;
    }
  };

  const startRaf = (): void => {
    if (!rafId && !video.paused && !video.ended) {
      rafId = window.requestAnimationFrame(tick);
    }
  };

  const syncPlayUI = (): void => {
    const isPlaying = !video.paused && !video.ended;
    playBtn.setAttribute('aria-pressed', isPlaying ? 'true' : 'false');
    playBtn.setAttribute('aria-label', isPlaying ? 'Pause' : 'Play');
    if (iconPause) iconPause.hidden = !isPlaying;
    if (iconPlay) iconPlay.hidden = isPlaying;
    if (playLabel) playLabel.textContent = isPlaying ? 'Pause' : 'Play';
    if (isPlaying) startRaf();
    else {
      stopRaf();
      updateProgress();
    }
  };

  const syncSoundUI = (): void => {
    const isMuted = video.muted;
    soundBtn.setAttribute('aria-pressed', isMuted ? 'false' : 'true');
    soundBtn.setAttribute('aria-label', isMuted ? 'Turn sound on' : 'Mute');
    soundBtn.classList.toggle('is-unmuted', !isMuted);
    if (iconMuted) iconMuted.hidden = !isMuted;
    if (iconUnmuted) iconUnmuted.hidden = isMuted;
    if (soundLabel) soundLabel.textContent = isMuted ? 'Turn sound on' : 'Mute';
  };

  // Honor reduced motion preference: do not force autoplay if user opted out.
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) {
    video.pause();
    video.removeAttribute('autoplay');
  } else {
    video.muted = true;
    video.playsInline = true;
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        syncPlayUI();
      });
    }
  }

  soundBtn.addEventListener('click', () => {
    video.muted = !video.muted;
    if (!video.muted && video.paused) {
      void video.play().catch(() => {});
    }
    syncSoundUI();
    syncPlayUI();
  });

  playBtn.addEventListener('click', () => {
    if (video.paused || video.ended) {
      void video.play().catch(() => {});
    } else {
      video.pause();
    }
    syncPlayUI();
  });

  // Clicking the video surface toggles play/pause smoothly.
  video.addEventListener('click', () => {
    if (video.paused || video.ended) {
      void video.play().catch(() => {});
    } else {
      video.pause();
    }
  });

  // Clicking the top green bar scrubs smoothly with zero visible timestamps.
  if (progressBar) {
    progressBar.addEventListener('click', (event) => {
      const duration = video.duration;
      if (!Number.isFinite(duration) || duration <= 0) return;
      const rect = progressBar.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      video.currentTime = ratio * duration;
      updateProgress();
    });
  }

  video.addEventListener('play', syncPlayUI);
  video.addEventListener('pause', syncPlayUI);
  video.addEventListener('timeupdate', updateProgress);
  video.addEventListener('loadedmetadata', updateProgress);
  video.addEventListener('volumechange', syncSoundUI);
  window.addEventListener('beforeunload', stopRaf);

  syncSoundUI();
  syncPlayUI();
  updateProgress();
}

function initParallaxAndMotion(): void {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return;

  gsap.registerPlugin(ScrollTrigger);

  // Smooth scroll (Osmo-style feel) synced cleanly to ScrollTrigger.
  const lenis = new Lenis({
    duration: 1.05,
    smoothWheel: true,
  });
  activeLenis = lenis;
  lenis.on('scroll', ScrollTrigger.update);
  const raf = (time: number): void => {
    lenis.raf(time * 1000);
  };
  gsap.ticker.add(raf);
  gsap.ticker.lagSmoothing(0);

  // Top hairline scroll progress bar.
  const progressBar = document.querySelector<HTMLElement>('[data-scroll-progress]');
  if (progressBar) {
    gsap.to(progressBar, {
      scaleX: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: document.documentElement,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.15,
      },
    });
  }

  // Hero video subtle scale settle on scroll (no downward drift onto caption below).
  const videoStage = document.querySelector<HTMLElement>('[data-parallax-video]');
  if (videoStage) {
    gsap.to(videoStage, {
      scale: 0.975,
      ease: 'none',
      scrollTrigger: {
        trigger: videoStage,
        start: 'top 18%',
        end: 'bottom top',
        scrub: 0.5,
      },
    });
  }

  // Subtle opposing depth parallax on desktop only (keeps mobile row aligned).
  const founderLayer1 = document.querySelector<HTMLElement>('[data-parallax-depth="1"]');
  const founderLayer2 = document.querySelector<HTMLElement>('[data-parallax-depth="2"]');
  const isDesktop = window.matchMedia('(min-width: 741px)').matches;
  if (isDesktop && founderLayer1 && founderLayer2) {
    const founderSection = founderLayer1.closest('section');
    if (founderSection) {
      gsap.fromTo(
        founderLayer1,
        { y: 6 },
        {
          y: -6,
          ease: 'none',
          scrollTrigger: {
            trigger: founderSection,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.6,
          },
        },
      );
      gsap.fromTo(
        founderLayer2,
        { y: -6 },
        {
          y: 6,
          ease: 'none',
          scrollTrigger: {
            trigger: founderSection,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.6,
          },
        },
      );
    }
  }

  // Gentle Family-style parallax settle on sections — NEVER hides content at opacity 0.
  const revealItems = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
  for (const el of revealItems) {
    gsap.fromTo(
      el,
      { y: 24 },
      {
        y: 0,
        ease: 'none',
        scrollTrigger: {
          trigger: el,
          start: 'top bottom',
          end: 'top 62%',
          scrub: 0.45,
        },
      },
    );
  }

  // Hook anchor smooth scrolls to Lenis when active.
  window.addEventListener('beforeunload', () => {
    gsap.ticker.remove(raf);
    lenis.destroy();
    activeLenis = null;
  });
}

function initReceiptScrollFocus(): void {
  const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-scroll-focus]'));
  if (!cards.length) return;
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced || typeof IntersectionObserver === 'undefined') {
    cards[0]?.classList.add('is-focused');
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        entry.target.classList.toggle('is-focused', entry.isIntersecting);
      }
    },
    {
      rootMargin: '-20% 0px -20% 0px',
      threshold: 0.25,
    },
  );
  for (const card of cards) {
    observer.observe(card);
  }
}

function initGlowStepCycle(): void {
  const groups = Array.from(document.querySelectorAll<HTMLElement>('[data-glow-steps]'));
  if (!groups.length) return;
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  for (const group of groups) {
    const steps = Array.from(group.querySelectorAll<HTMLElement>('[data-glow-step]'));
    if (steps.length < 2) continue;

    let active = 0;
    let paused = false;

    const setLit = (index: number): void => {
      active = index;
      steps.forEach((el, i) => {
        el.classList.toggle('is-lit', i === index);
      });
    };

    steps.forEach((step, idx) => {
      step.addEventListener('mouseenter', () => {
        paused = true;
        setLit(idx);
      });
      step.addEventListener('mouseleave', () => {
        paused = false;
      });
      step.addEventListener('click', () => {
        paused = true;
        setLit(idx);
      });
    });

    if (!prefersReduced) {
      const timer = window.setInterval(() => {
        if (paused) return;
        const panel = group.closest<HTMLElement>('[data-example-panel]');
        if (panel?.hidden) return;
        setLit((active + 1) % steps.length);
      }, 2400);
      window.addEventListener('beforeunload', () => window.clearInterval(timer));
    }
  }
}

function initMobileNav(): void {
  const header = document.querySelector<HTMLElement>('[data-site-header]');
  const btn = document.querySelector<HTMLButtonElement>('[data-mobile-menu-btn]');
  const panel = document.querySelector<HTMLElement>('[data-mobile-nav]');
  if (!btn || !panel) return;

  let closeTimer: number | null = null;
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const setOpen = (open: boolean): void => {
    if (closeTimer !== null) {
      window.clearTimeout(closeTimer);
      closeTimer = null;
    }

    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    header?.classList.toggle('is-menu-open', open);
    document.body.classList.toggle('is-mobile-nav-open', open);

    if (open) {
      panel.hidden = false;
      // Trigger transition on next frame after removing [hidden].
      requestAnimationFrame(() => {
        panel.classList.add('is-open');
      });
    } else {
      panel.classList.remove('is-open');
      if (prefersReduced) {
        panel.hidden = true;
      } else {
        closeTimer = window.setTimeout(() => {
          panel.hidden = true;
          closeTimer = null;
        }, 220);
      }
    }
  };

  btn.addEventListener('click', () => {
    setOpen(panel.hidden || !panel.classList.contains('is-open'));
  });

  panel.querySelectorAll<HTMLAnchorElement>('[data-mobile-nav-link]').forEach((link) => {
    link.addEventListener('click', () => setOpen(false));
  });

  panel.addEventListener('click', (event) => {
    if (event.target === panel || event.target === panel.querySelector('.sts-mobile-nav__panel')) {
      setOpen(false);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.hidden) {
      setOpen(false);
      btn.focus();
    }
  });

  window.matchMedia('(min-width: 821px)').addEventListener('change', (mq) => {
    if (mq.matches && !panel.hidden) setOpen(false);
  });
}

function initHeaderScrollState(): void {
  const header = document.querySelector<HTMLElement>('[data-site-header]');
  if (!header) return;
  const sync = (): void => {
    header.classList.toggle('is-scrolled', window.scrollY > 24);
  };
  sync();
  window.addEventListener('scroll', sync, { passive: true });
}

function initProofShowcase(): void {
  const root = document.querySelector<HTMLElement>('[data-proof-showcase]');
  const track = root?.querySelector<HTMLElement>('[data-proof-track]');
  const prevBtn = root?.querySelector<HTMLButtonElement>('[data-proof-prev]');
  const nextBtn = root?.querySelector<HTMLButtonElement>('[data-proof-next]');
  if (!root || !track || !prevBtn || !nextBtn) return;

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isDesktop = (): boolean => window.matchMedia('(min-width: 900px)').matches;

  const getStep = (): number => {
    const first = track.querySelector<HTMLElement>('.proof-slide');
    if (!first) return 380;
    const style = window.getComputedStyle(track);
    const gap = parseFloat(style.columnGap || style.gap || '20') || 20;
    return first.getBoundingClientRect().width + gap;
  };

  const syncButtons = (): void => {
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    prevBtn.disabled = track.scrollLeft <= 2;
    nextBtn.disabled = track.scrollLeft >= maxScroll - 2;
  };

  prevBtn.addEventListener('click', () => {
    track.scrollBy({ left: -getStep(), behavior: prefersReduced ? 'auto' : 'smooth' });
  });

  nextBtn.addEventListener('click', () => {
    track.scrollBy({ left: getStep(), behavior: prefersReduced ? 'auto' : 'smooth' });
  });

  track.addEventListener('scroll', syncButtons, { passive: true });
  window.addEventListener('resize', syncButtons, { passive: true });

  let paused = false;
  root.addEventListener('mouseenter', () => {
    paused = true;
  });
  root.addEventListener('mouseleave', () => {
    paused = false;
  });
  root.addEventListener('focusin', () => {
    paused = true;
  });
  root.addEventListener('focusout', () => {
    paused = false;
  });

  if (!prefersReduced) {
    const timer = window.setInterval(() => {
      if (paused || !isDesktop()) return;
      const maxScroll = track.scrollWidth - track.clientWidth;
      if (maxScroll <= 4) return;
      if (track.scrollLeft >= maxScroll - 4) {
        track.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        track.scrollBy({ left: getStep(), behavior: 'smooth' });
      }
    }, 4500);
    window.addEventListener('beforeunload', () => window.clearInterval(timer));
  }

  syncButtons();
}

function initReceiptLightbox(): void {
  const dialog = document.querySelector<HTMLDialogElement>('[data-lightbox-dialog]');
  const triggers = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-lightbox-open]'));
  if (!dialog || !triggers.length || typeof dialog.showModal !== 'function') return;

  const imgEl = dialog.querySelector<HTMLImageElement>('[data-lightbox-img]');
  const titleEl = dialog.querySelector<HTMLElement>('[data-lightbox-title]');
  const counterEl = dialog.querySelector<HTMLElement>('[data-lightbox-counter]');
  const captionEl = dialog.querySelector<HTMLElement>('[data-lightbox-caption]');
  const zoomBtn = dialog.querySelector<HTMLButtonElement>('[data-lightbox-zoom]');
  const prevBtn = dialog.querySelector<HTMLButtonElement>('[data-lightbox-prev]');
  const nextBtn = dialog.querySelector<HTMLButtonElement>('[data-lightbox-next]');
  const closeBtn = dialog.querySelector<HTMLButtonElement>('[data-lightbox-close]');
  const stageEl = dialog.querySelector<HTMLElement>('[data-lightbox-stage]');
  if (!imgEl || !titleEl || !counterEl || !captionEl || !zoomBtn || !prevBtn || !nextBtn || !closeBtn) {
    return;
  }

  let currentIndex = 0;
  let zoomed = false;
  let lastTrigger: HTMLButtonElement | null = null;

  const setZoom = (next: boolean): void => {
    zoomed = next;
    imgEl.classList.toggle('is-zoomed', zoomed);
    stageEl?.classList.toggle('is-zoomed', zoomed);
    zoomBtn.setAttribute('aria-pressed', zoomed ? 'true' : 'false');
    zoomBtn.textContent = zoomed ? 'Reset zoom' : 'Zoom in';
  };

  const renderSlide = (index: number): void => {
    const total = triggers.length;
    currentIndex = ((index % total) + total) % total;
    const item = triggers[currentIndex];
    if (!item) return;
    imgEl.src = item.dataset.src ?? '';
    imgEl.alt = item.dataset.alt ?? '';
    titleEl.textContent = item.dataset.title ?? '';
    captionEl.textContent = item.dataset.caption ?? '';
    counterEl.textContent = `${currentIndex + 1} / ${total}`;
    setZoom(false);
  };

  triggers.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      lastTrigger = btn;
      renderSlide(idx);
      dialog.showModal();
      closeBtn.focus();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-lightbox-open-alias]').forEach((alias) => {
    alias.addEventListener('click', () => {
      const idx = Number(alias.dataset.lightboxOpenAlias ?? '0');
      const target = triggers[idx];
      if (!target) return;
      lastTrigger = alias;
      renderSlide(idx);
      dialog.showModal();
      closeBtn.focus();
    });
  });

  prevBtn.addEventListener('click', () => renderSlide(currentIndex - 1));
  nextBtn.addEventListener('click', () => renderSlide(currentIndex + 1));
  zoomBtn.addEventListener('click', () => setZoom(!zoomed));
  imgEl.addEventListener('click', () => setZoom(!zoomed));
  closeBtn.addEventListener('click', () => dialog.close());

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) {
      dialog.close();
    }
  });

  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      renderSlide(currentIndex - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      renderSlide(currentIndex + 1);
    } else if (event.key === 'z' || event.key === 'Z') {
      event.preventDefault();
      setZoom(!zoomed);
    }
  });

  dialog.addEventListener('close', () => {
    setZoom(false);
    lastTrigger?.focus();
  });
}

function initResultsReveal(): void {
  const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-case-reveal]'));
  if (!nodes.length) return;
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced || typeof IntersectionObserver === 'undefined') return;

  nodes.forEach((el) => el.classList.add('is-reveal-ready'));
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.08, rootMargin: '0px 0px -40px 0px' },
  );
  nodes.forEach((el) => observer.observe(el));
}

function initMobileStickyVisibility(): void {
  const bar = document.querySelector<HTMLElement>('[data-mobile-sticky-cta]');
  if (!bar || typeof IntersectionObserver === 'undefined') return;
  const targets = ['#book-call', '#review']
    .map((sel) => document.querySelector<HTMLElement>(sel))
    .filter((el): el is HTMLElement => Boolean(el));
  if (!targets.length) return;

  const visible = new Set<Element>();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      bar.classList.toggle('is-hidden-near-booking', visible.size > 0);
    },
    { threshold: 0.18 },
  );
  targets.forEach((el) => observer.observe(el));
}

function initCalendlyEmbedPlaceholder(): void {
  const wraps = document.querySelectorAll<HTMLElement>('.book-ed__embed-wrap');
  wraps.forEach((wrap) => {
    const iframe = wrap.querySelector('iframe');
    if (!iframe) return;
    iframe.addEventListener('load', () => {
      wrap.classList.add('is-loaded');
    });
  });
}

function initFoundersHorizontalScroll(): void {
  const section = document.querySelector<HTMLElement>('[data-founders-scroll]');
  const spacer = section?.querySelector<HTMLElement>('[data-founders-spacer]');
  const sticky = section?.querySelector<HTMLElement>('.founders-h__sticky');
  const viewport = section?.querySelector<HTMLElement>('[data-founders-viewport]');
  const track = section?.querySelector<HTMLElement>('[data-founders-track]');
  const counter = section?.querySelector<HTMLElement>('[data-founders-counter]');
  const fill = section?.querySelector<HTMLElement>('[data-founders-fill]');
  const prevBtn = section?.querySelector<HTMLButtonElement>('[data-founders-prev]');
  const nextBtn = section?.querySelector<HTMLButtonElement>('[data-founders-next]');
  if (!section || !spacer || !sticky || !viewport || !track) return;

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const desktopMQ = window.matchMedia('(min-width: 861px)');
  let rafId = 0;
  let lastDesktopWidth = window.innerWidth;
  let maxShift = 0;
  let currentProgress = 0;

  const updateIndicator = (progress: number): void => {
    const p = Math.min(1, Math.max(0, progress));
    currentProgress = p;
    if (fill) fill.style.transform = `scaleX(${(0.5 + p * 0.5).toFixed(4)})`;
    if (counter) counter.textContent = p >= 0.45 ? '02 / 02' : '01 / 02';
    if (prevBtn) prevBtn.disabled = p <= 0.12;
    if (nextBtn) nextBtn.disabled = p >= 0.88;
  };

  // --- Mode A: Mobile / Tablet (<= 860px) uses bulletproof native scroll-snap carousel ---
  const syncMobileCarousel = (): void => {
    const maxScroll = Math.max(1, viewport.scrollWidth - viewport.clientWidth);
    updateIndicator(viewport.scrollLeft / maxScroll);
  };

  // --- Mode B: Desktop (>= 861px) uses Arkyniq-style sticky scroll-to-horizontal ---
  const getDesktopBounds = (): { top: number; scrollable: number; shift: number } => {
    const cards = track.querySelectorAll<HTMLElement>('.founder-card');
    const lastCard = cards[cards.length - 1];
    const paddingRight = parseFloat(window.getComputedStyle(track).paddingRight) || 0;
    const rawShift = lastCard
      ? lastCard.offsetLeft + lastCard.offsetWidth + paddingRight - viewport.clientWidth
      : track.scrollWidth - viewport.clientWidth;
    const shift = Math.max(0, rawShift);
    const stickyH = sticky.offsetHeight || 520;
    const top = spacer.getBoundingClientRect().top + window.scrollY;
    const scrollable = Math.max(1, spacer.offsetHeight - stickyH);
    return { top, scrollable, shift };
  };

  const applyMode = (forceHeight = false): void => {
    if (prefersReduced || !desktopMQ.matches) {
      section.classList.remove('is-pinned');
      spacer.style.height = '';
      track.style.transform = '';
      maxShift = 0;
      syncMobileCarousel();
      return;
    }

    // Only recompute spacer height when entering desktop mode or horizontal width actually changed.
    const widthChanged = Math.abs(window.innerWidth - lastDesktopWidth) > 2;
    if (!forceHeight && !widthChanged && section.classList.contains('is-pinned')) {
      renderDesktop();
      return;
    }
    lastDesktopWidth = window.innerWidth;
    viewport.scrollLeft = 0;

    const { shift } = getDesktopBounds();
    maxShift = shift;
    if (maxShift > 8) {
      section.classList.add('is-pinned');
      const stickyH = sticky.offsetHeight || 520;
      const travel = Math.max(maxShift, 420);
      spacer.style.height = `${stickyH + travel}px`;
    } else {
      section.classList.remove('is-pinned');
      spacer.style.height = '';
    }
    renderDesktop();
  };

  const renderDesktop = (): void => {
    rafId = 0;
    if (prefersReduced || !desktopMQ.matches || maxShift <= 8) return;
    const { scrollable, shift } = getDesktopBounds();
    maxShift = shift;
    const rect = spacer.getBoundingClientRect();
    const progress = Math.min(1, Math.max(0, -rect.top / scrollable));
    track.style.transform = `translate3d(-${(progress * maxShift).toFixed(2)}px, 0, 0)`;
    updateIndicator(progress);
  };

  const goToFounder = (index: 0 | 1): void => {
    if (prefersReduced || !desktopMQ.matches) {
      const maxScroll = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
      viewport.scrollTo({
        left: index === 0 ? 0 : maxScroll,
        behavior: prefersReduced ? 'auto' : 'smooth',
      });
      return;
    }
    if (maxShift <= 8) return;
    const { top, scrollable } = getDesktopBounds();
    const targetY = top + scrollable * index;
    if (activeLenis) activeLenis.scrollTo(targetY, { duration: 0.6 });
    else window.scrollTo({ top: targetY, behavior: 'smooth' });
  };

  // Mobile / Tablet (<= 860px): pure native horizontal carousel (zero sticky / black-screen risk),
  // PLUS a rock-solid bidirectional scroll handoff driven purely by actual scrollLeft position:
  //   Coming from above -> Manish appears first -> down slides to Yash -> next down goes to CTA.
  //   Coming from below -> Yash appears first   -> up slides to Manish -> next up goes back up.
  let mobileTouchX = 0;
  let mobileTouchY = 0;
  let mobileCheckDir: 'down' | 'up' | null = null;
  let mobileGateCooldown = false;
  let cooldownTimer: number | null = null;

  prevBtn?.addEventListener('click', () => goToFounder(0));
  nextBtn?.addEventListener('click', () => goToFounder(1));

  // Keep the starting card deterministic whenever #founders is completely off-screen:
  //   below the viewport (user is above it) -> Manish ready first on scroll down.
  //   above the viewport (user is below it) -> Yash ready first on scroll up.
  const syncOffscreenCard = (): void => {
    if (desktopMQ.matches || prefersReduced || mobileGateCooldown) return;
    const maxScroll = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
    if (maxScroll <= 16) return;
    const r = section.getBoundingClientRect();
    const vh = window.innerHeight;
    if (r.top > vh * 0.92 && viewport.scrollLeft !== 0) {
      viewport.scrollLeft = 0;
      syncMobileCarousel();
    } else if (r.bottom < vh * 0.22 && Math.abs(viewport.scrollLeft - maxScroll) > 2) {
      viewport.scrollLeft = maxScroll;
      syncMobileCarousel();
    }
  };

  window.addEventListener('scroll', syncOffscreenCard, { passive: true });

  const getMobileGateDirection = (dir: 'down' | 'up'): boolean => {
    if (desktopMQ.matches || prefersReduced || mobileGateCooldown) return false;
    const maxScroll = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
    if (maxScroll <= 16) return false;
    const r = section.getBoundingClientRect();
    const vh = window.innerHeight;
    if (dir === 'down') {
      const framedDown = r.top <= vh * 0.42 && r.bottom >= vh * 0.45;
      return framedDown && viewport.scrollLeft < maxScroll * 0.25;
    }
    const framedUp = r.top <= vh * 0.34 && r.bottom >= vh * 0.42;
    return framedUp && viewport.scrollLeft > maxScroll * 0.75;
  };

  const slideMobileTo = (index: 0 | 1): void => {
    mobileGateCooldown = true;
    if (cooldownTimer !== null) window.clearTimeout(cooldownTimer);
    const maxScroll = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
    viewport.scrollTo({ left: index === 0 ? 0 : maxScroll, behavior: 'smooth' });
    cooldownTimer = window.setTimeout(() => {
      mobileGateCooldown = false;
      cooldownTimer = null;
    }, 680);
  };

  window.addEventListener(
    'touchstart',
    (event) => {
      if (event.touches.length !== 1) return;
      const t = event.touches[0];
      if (!t) return;
      mobileTouchX = t.clientX;
      mobileTouchY = t.clientY;
      if (getMobileGateDirection('down')) mobileCheckDir = 'down';
      else if (getMobileGateDirection('up')) mobileCheckDir = 'up';
      else mobileCheckDir = null;
    },
    { passive: true, capture: true },
  );

  window.addEventListener(
    'touchmove',
    (event) => {
      if (desktopMQ.matches || prefersReduced) return;
      if (mobileGateCooldown) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (!mobileCheckDir || event.touches.length !== 1) return;
      const t = event.touches[0];
      if (!t) return;
      const dx = t.clientX - mobileTouchX;
      const dy = t.clientY - mobileTouchY;
      // Leave horizontal swipes alone so the native scroll-snap carousel handles them directly.
      if (Math.abs(dx) > Math.abs(dy)) return;
      if (mobileCheckDir === 'down' && dy < -14) {
        mobileCheckDir = null;
        event.preventDefault();
        event.stopPropagation();
        slideMobileTo(1);
      } else if (mobileCheckDir === 'up' && dy > 14) {
        mobileCheckDir = null;
        event.preventDefault();
        event.stopPropagation();
        slideMobileTo(0);
      }
    },
    { passive: false, capture: true },
  );

  window.addEventListener(
    'touchend',
    () => {
      mobileCheckDir = null;
    },
    { passive: true, capture: true },
  );

  // Capture phase ensures our gate intercepts before Lenis smooth-scroll consumes the wheel event.
  window.addEventListener(
    'wheel',
    (event) => {
      if (desktopMQ.matches || prefersReduced) return;
      if (mobileGateCooldown) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      if (event.deltaY > 10 && getMobileGateDirection('down')) {
        event.preventDefault();
        event.stopPropagation();
        slideMobileTo(1);
      } else if (event.deltaY < -10 && getMobileGateDirection('up')) {
        event.preventDefault();
        event.stopPropagation();
        slideMobileTo(0);
      }
    },
    { passive: false, capture: true },
  );

  viewport.addEventListener(
    'scroll',
    () => {
      if (prefersReduced || !desktopMQ.matches) syncMobileCarousel();
    },
    { passive: true },
  );

  // Desktop horizontal trackpad swipe support.
  let wheelLock = false;
  viewport.addEventListener(
    'wheel',
    (event) => {
      if (prefersReduced || !desktopMQ.matches || maxShift <= 8) return;
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY) * 1.25 && Math.abs(event.deltaX) > 12) {
        event.preventDefault();
        if (wheelLock) return;
        wheelLock = true;
        window.setTimeout(() => {
          wheelLock = false;
        }, 420);
        if (event.deltaX > 0 && currentProgress < 0.85) goToFounder(1);
        else if (event.deltaX < 0 && currentProgress > 0.15) goToFounder(0);
      }
    },
    { passive: false },
  );

  window.addEventListener(
    'scroll',
    () => {
      if (!prefersReduced && desktopMQ.matches && !rafId) {
        rafId = window.requestAnimationFrame(renderDesktop);
      }
    },
    { passive: true },
  );

  window.addEventListener('resize', () => applyMode(false), { passive: true });
  desktopMQ.addEventListener('change', () => applyMode(true));
  window.addEventListener('load', () => applyMode(true));
  applyMode(true);
}

function init(): void {
  initMobileNav();
  initHeaderScrollState();
  initMobileStickyVisibility();
  initCalendlyEmbedPlaceholder();
  initFoundersHorizontalScroll();
  initProofShowcase();
  initReceiptLightbox();
  initResultsReveal();
  initHeroVideo();
  initGlowStepCycle();
  initReceiptScrollFocus();
  initParallaxAndMotion();
  initCleanSectionLinks();
  initCtaFocusHandoff();
  initInteractiveExample();
  initOptionalWalkthrough();
  initCaseDisclosureTracking();
  initReviewForm();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
