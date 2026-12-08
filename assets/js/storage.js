(function (global) {
  'use strict';

  const KEYS = {
    PROFILE: 'internmatch_ai_v1_profile',
    BOOKMARKS: 'internmatch_ai_v1_bookmarks',
    APPLICATIONS: 'internmatch_ai_v1_applications',
    LEARNING: 'internmatch_ai_v1_learning_plan',
    READINESS: 'internmatch_ai_v1_readiness',
    EVENTS: 'internmatch_ai_v1_event_registrations',
    FEED_POSTS: 'internmatch_ai_v1_feed_posts',
    FOLLOWING: 'internmatch_ai_v1_following',
    CREDITS: 'internmatch_ai_v1_credits',
    THEME: 'internmatch_ai_v1_theme',
    ACTIVE_VIEW: 'internmatch_ai_v1_active_view'
  };

  function clone(val) {
    return JSON.parse(JSON.stringify(val));
  }

  function safeRead(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      if (raw === null) return clone(fallback);
      const parsed = JSON.parse(raw);
      return parsed !== null && parsed !== undefined ? parsed : clone(fallback);
    } catch (_err) {
      return clone(fallback);
    }
  }

  function safeWrite(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_err) {
      return false;
    }
  }

  function loadState() {
    const D = global.InternMatchData;
    const profile = safeRead(KEYS.PROFILE, D.DEFAULT_PROFILE);
    if (!Array.isArray(profile.skills)) profile.skills = clone(D.DEFAULT_PROFILE.skills);
    if (!Array.isArray(profile.preferredTracks)) profile.preferredTracks = clone(D.DEFAULT_PROFILE.preferredTracks);

    const bookmarks = safeRead(KEYS.BOOKMARKS, D.DEFAULT_BOOKMARKS);
    const applications = safeRead(KEYS.APPLICATIONS, D.DEFAULT_APPLICATIONS);
    const learningPlan = safeRead(KEYS.LEARNING, D.DEFAULT_LEARNING_PLAN);
    const readiness = safeRead(KEYS.READINESS, D.DEFAULT_READINESS);
    const eventRegistrations = safeRead(KEYS.EVENTS, D.DEFAULT_EVENT_REGISTRATIONS);
    const feedPosts = safeRead(KEYS.FEED_POSTS, D.DEFAULT_FEED_POSTS);
    const following = safeRead(KEYS.FOLLOWING, D.DEFAULT_FOLLOWING);
    const credits = safeRead(KEYS.CREDITS, D.DEFAULT_CREDITS);
    const theme = safeRead(KEYS.THEME, 'light');
    const activeView = safeRead(KEYS.ACTIVE_VIEW, 'discover');

    return {
      profile,
      bookmarks: Array.isArray(bookmarks) ? bookmarks : clone(D.DEFAULT_BOOKMARKS),
      applications: Array.isArray(applications) ? applications : clone(D.DEFAULT_APPLICATIONS),
      learningPlan: Array.isArray(learningPlan) ? learningPlan : clone(D.DEFAULT_LEARNING_PLAN),
      readiness: Array.isArray(readiness) ? readiness : clone(D.DEFAULT_READINESS),
      eventRegistrations: eventRegistrations && typeof eventRegistrations === 'object' && !Array.isArray(eventRegistrations)
        ? eventRegistrations
        : clone(D.DEFAULT_EVENT_REGISTRATIONS),
      feedPosts: Array.isArray(feedPosts) ? feedPosts : clone(D.DEFAULT_FEED_POSTS),
      following: Array.isArray(following) ? following : clone(D.DEFAULT_FOLLOWING),
      credits: typeof credits === 'number' && Number.isFinite(credits) ? credits : D.DEFAULT_CREDITS,
      theme: theme === 'dark' ? 'dark' : 'light',
      activeView: ['discover', 'events', 'feed', 'tracker', 'insights', 'profile'].includes(activeView) ? activeView : 'discover'
    };
  }

  function saveProfile(profile) {
    return safeWrite(KEYS.PROFILE, profile);
  }

  function saveBookmarks(bookmarks) {
    return safeWrite(KEYS.BOOKMARKS, bookmarks);
  }

  function saveApplications(applications) {
    return safeWrite(KEYS.APPLICATIONS, applications);
  }

  function saveLearningPlan(plan) {
    return safeWrite(KEYS.LEARNING, plan);
  }

  function saveReadiness(readiness) {
    return safeWrite(KEYS.READINESS, readiness);
  }

  function saveEventRegistrations(regs) {
    return safeWrite(KEYS.EVENTS, regs);
  }

  function saveFeedPosts(posts) {
    return safeWrite(KEYS.FEED_POSTS, posts);
  }

  function saveFollowing(following) {
    return safeWrite(KEYS.FOLLOWING, following);
  }

  function saveCredits(credits) {
    return safeWrite(KEYS.CREDITS, credits);
  }

  function saveTheme(theme) {
    return safeWrite(KEYS.THEME, theme);
  }

  function saveActiveView(view) {
    return safeWrite(KEYS.ACTIVE_VIEW, view);
  }

  function resetAll() {
    const D = global.InternMatchData;
    saveProfile(clone(D.DEFAULT_PROFILE));
    saveBookmarks(clone(D.DEFAULT_BOOKMARKS));
    saveApplications(clone(D.DEFAULT_APPLICATIONS));
    saveLearningPlan(clone(D.DEFAULT_LEARNING_PLAN));
    saveReadiness(clone(D.DEFAULT_READINESS));
    saveEventRegistrations(clone(D.DEFAULT_EVENT_REGISTRATIONS));
    saveFeedPosts(clone(D.DEFAULT_FEED_POSTS));
    saveFollowing(clone(D.DEFAULT_FOLLOWING));
    saveCredits(D.DEFAULT_CREDITS);
    return loadState();
  }

  global.InternMatchStorage = {
    loadState,
    saveProfile,
    saveBookmarks,
    saveApplications,
    saveLearningPlan,
    saveReadiness,
    saveEventRegistrations,
    saveFeedPosts,
    saveFollowing,
    saveCredits,
    saveTheme,
    saveActiveView,
    resetAll
  };
})(window);
