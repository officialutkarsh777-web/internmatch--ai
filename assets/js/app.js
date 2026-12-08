(function (global) {
  'use strict';

  const Data = global.InternMatchData;
  const Storage = global.InternMatchStorage;
  const Engine = global.InternMatchEngine;

  const STATUS_FLOW = ['Saved', 'Applied', 'Shortlisted', 'Interview', 'Offer', 'Withdrawn'];
  const ADVANCE_SEQUENCE = ['Saved', 'Applied', 'Shortlisted', 'Interview', 'Offer'];
  const QUICK_SKILLS = [
    'TypeScript', 'Next.js', 'Node.js', 'Docker', 'FastAPI',
    'PyTorch', 'PostgreSQL', 'AWS', 'Figma', 'Flutter', 'REST APIs', 'CI/CD'
  ];

  let state = Storage.loadState();

  const filters = {
    search: '',
    track: 'All',
    mode: 'All',
    minMatch: 0,
    minStipend: 0,
    sortBy: 'match',
    ppoOnly: false,
    bookmarkedOnly: false
  };

  const trackerFilters = {
    status: 'All',
    search: '',
    expandedPitches: new Set()
  };

  const eventFilters = {
    search: '',
    type: 'All',
    mode: 'All',
    sortBy: 'fit',
    ppiOnly: false,
    savedOnly: false
  };

  const feedFilters = {
    tab: 'all',
    search: '',
    creatorId: null,
    openComments: new Set()
  };

  let activeApplyInternshipId = null;

  // --------------------------------------------------------------------------
  // Utilities
  // --------------------------------------------------------------------------

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatInr(amount) {
    return '₹' + Number(amount || 0).toLocaleString('en-IN');
  }

  function daysUntil(dateStr) {
    if (!dateStr) return 999;
    const target = new Date(dateStr + 'T23:59:59');
    const now = new Date();
    const diff = Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return diff;
  }

  function formatDeadline(dateStr) {
    const d = daysUntil(dateStr);
    if (d < 0) return 'Closed';
    if (d === 0) return 'Due today';
    if (d <= 7) return `${d}d left`;
    return dateStr;
  }

  function getInitials(name) {
    const parts = String(name || 'IM').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'IM';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function showToast(message) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 2800);
  }

  function computeProfileStrength(profile) {
    let score = 0;
    if (profile.name && profile.name.trim()) score += 12;
    if (profile.college && profile.college.trim()) score += 12;
    if (profile.degree && profile.degree.trim()) score += 10;
    if (profile.gradYear) score += 8;
    if (Number(profile.cgpa) > 0) score += 10;
    if (profile.portfolioUrl && profile.portfolioUrl.trim()) score += 12;
    if (profile.highlight && profile.highlight.trim().length >= 20) score += 12;
    const skillPts = Math.min(16, (profile.skills || []).length * 2.5);
    score += skillPts;
    if ((profile.preferredTracks || []).length > 0) score += 8;
    return Math.min(100, Math.round(score));
  }

  function getEnrichedInternships() {
    return Data.INTERNSHIPS.map((item) => ({
      ...item,
      match: Engine.computeMatch(state.profile, item)
    }));
  }

  function getApplicationByInternshipId(internshipId) {
    return state.applications.find((app) => app.internshipId === internshipId) || null;
  }

  // --------------------------------------------------------------------------
  // Theme & Navigation
  // --------------------------------------------------------------------------

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const sun = document.getElementById('theme-icon-sun');
    const moon = document.getElementById('theme-icon-moon');
    if (sun && moon) {
      sun.classList.toggle('hidden', theme !== 'dark');
      moon.classList.toggle('hidden', theme === 'dark');
    }
  }

  function setActiveView(viewName) {
    const valid = ['discover', 'events', 'feed', 'tracker', 'insights', 'profile'].includes(viewName) ? viewName : 'discover';
    state.activeView = valid;
    Storage.saveActiveView(valid);

    document.querySelectorAll('.view-section').forEach((sec) => {
      sec.classList.toggle('active', sec.id === 'view-' + valid);
    });

    document.querySelectorAll('[data-nav]').forEach((btn) => {
      if (btn.classList.contains('nav-tab') || btn.classList.contains('mobile-nav-btn')) {
        btn.classList.toggle('active', btn.getAttribute('data-nav') === valid);
      }
    });

    if (valid === 'discover') renderDiscover();
    if (valid === 'events') renderEvents();
    if (valid === 'feed') renderFeed();
    if (valid === 'tracker') renderTracker();
    if (valid === 'insights') renderInsights();
    if (valid === 'profile') renderProfile();

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // --------------------------------------------------------------------------
  // Header & Hero KPIs
  // --------------------------------------------------------------------------

  function renderHeaderAndHero() {
    const p = state.profile;
    const enriched = getEnrichedInternships();
    const strongCount = enriched.filter((i) => i.match.totalScore >= 75).length;
    const avgScore = enriched.length
      ? Math.round(enriched.reduce((acc, i) => acc + i.match.totalScore, 0) / enriched.length)
      : 0;

    document.getElementById('mini-avatar').textContent = getInitials(p.name);
    document.getElementById('mini-name').textContent = p.name || 'Campus Student';
    document.getElementById('mini-sub').textContent = `${p.degree || 'Engineering'} · Class of ${p.gradYear || 2027} · CGPA ${Number(p.cgpa || 0).toFixed(1)}`;
    document.getElementById('mini-skills').textContent = `${(p.skills || []).length} skills · ${(p.preferredTracks || []).length} tracks`;

    document.getElementById('kpi-top-matches').textContent = String(strongCount);
    document.getElementById('kpi-avg-score').textContent = avgScore + '%';
    document.getElementById('kpi-bookmarks').textContent = String(state.bookmarks.length);
    document.getElementById('kpi-applications').textContent = String(state.applications.length);
    document.getElementById('nav-tracker-count').textContent = String(state.applications.length);
    const evCount = Object.keys(state.eventRegistrations || {}).length;
    const evBadge = document.getElementById('nav-events-count');
    if (evBadge) evBadge.textContent = String(evCount);
  }

  // --------------------------------------------------------------------------
  // View 1: Discover & Match
  // --------------------------------------------------------------------------

  function renderTrackPills() {
    const container = document.getElementById('track-pills');
    const tracks = ['All', ...Data.TRACK_LIST];
    container.innerHTML = tracks
      .map((t) => {
        const active = filters.track === t ? 'active' : '';
        return `<button type="button" class="pill-btn ${active}" data-track="${escapeHtml(t)}">${escapeHtml(t)}</button>`;
      })
      .join('');
  }

  function renderDiscover() {
    renderTrackPills();

    const q = filters.search.trim().toLowerCase();
    const enriched = getEnrichedInternships();

    const filtered = enriched.filter((item) => {
      if (filters.track !== 'All' && item.track !== filters.track) return false;
      if (filters.mode !== 'All' && item.mode !== filters.mode) return false;
      if (item.match.totalScore < filters.minMatch) return false;
      if (item.stipend < filters.minStipend) return false;
      if (filters.ppoOnly && !item.ppoAvailable) return false;
      if (filters.bookmarkedOnly && !state.bookmarks.includes(item.id)) return false;

      if (q) {
        const haystack = [
          item.title,
          item.company,
          item.track,
          item.location,
          item.mode,
          item.description,
          ...(item.requiredSkills || []),
          ...(item.bonusSkills || [])
        ].join(' ').toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (filters.sortBy === 'stipend') return b.stipend - a.stipend || b.match.totalScore - a.match.totalScore;
      if (filters.sortBy === 'deadline') return daysUntil(a.deadline) - daysUntil(b.deadline);
      if (filters.sortBy === 'newest') return a.postedDaysAgo - b.postedDaysAgo;
      return b.match.totalScore - a.match.totalScore || b.stipend - a.stipend;
    });

    const resultsCount = document.getElementById('results-count');
    resultsCount.textContent = `Showing ${filtered.length} of ${enriched.length} roles`;

    const grid = document.getElementById('internship-grid');
    const empty = document.getElementById('discover-empty');

    if (filtered.length === 0) {
      grid.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }

    empty.classList.add('hidden');
    grid.innerHTML = filtered.map((item) => renderInternshipCard(item)).join('');
  }

  function renderInternshipCard(item) {
    const m = item.match;
    const isSaved = state.bookmarks.includes(item.id);
    const tracked = getApplicationByInternshipId(item.id);

    const skillChips = [
      ...m.matchedRequired.slice(0, 3).map((s) => `<span class="skill-chip skill-matched">✓ ${escapeHtml(s)}</span>`),
      ...m.adjacentRequired.slice(0, 1).map((a) => `<span class="skill-chip skill-adjacent">~ ${escapeHtml(a.skill)}</span>`),
      ...m.missingRequired.slice(0, 2).map((s) => `<span class="skill-chip skill-missing">+ ${escapeHtml(s)}</span>`)
    ].join('');

    return `
      <article class="intern-card" data-id="${escapeHtml(item.id)}">
        <div class="card-top">
          <div class="company-row">
            <div class="company-logo" style="background: ${escapeHtml(item.accent)}">${escapeHtml(item.monogram)}</div>
            <div class="role-heading">
              <h3 class="role-title">${escapeHtml(item.title)}</h3>
              <div class="company-sub">${escapeHtml(item.company)} · ${escapeHtml(item.location)} (${escapeHtml(item.mode)})</div>
            </div>
          </div>
          <div class="match-badge ${m.tierClass}" title="${escapeHtml(m.tier)}">
            <span class="score-num">${m.totalScore}%</span>
            <span class="score-lbl">Match</span>
          </div>
        </div>

        <div class="card-badges">
          <span class="tag-badge">${escapeHtml(item.track)}</span>
          ${item.verifiedWeb ? '<span class="tag-badge tag-official">Official Program</span>' : ''}
          ${item.campusPartner ? '<span class="tag-badge tag-campus">Campus Partner</span>' : ''}
          ${item.ppoAvailable ? '<span class="tag-badge tag-ppo">PPO Opportunity</span>' : ''}
          ${tracked ? `<span class="tag-badge tag-applied">Tracked: ${escapeHtml(tracked.status)}</span>` : ''}
        </div>

        <div class="card-meta-grid">
          <div class="meta-item">
            <span class="meta-label">Stipend</span>
            <span class="meta-val">${formatInr(item.stipend)}/mo</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Duration</span>
            <span class="meta-val">${escapeHtml(item.duration)}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Batch / CGPA</span>
            <span class="meta-val">${escapeHtml(item.eligibleYears.join('/'))} · ${item.minCgpa}+</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Deadline</span>
            <span class="meta-val">${escapeHtml(formatDeadline(item.deadline))}</span>
          </div>
        </div>

        <div class="skill-chip-row">${skillChips}</div>

        <div class="match-tip">${escapeHtml(m.recommendation)}</div>

        <div class="card-actions">
          <button type="button" class="btn btn-secondary btn-sm btn-details" data-action="details" data-id="${escapeHtml(item.id)}">
            Match Breakdown
          </button>
          ${
            tracked
              ? `<button type="button" class="btn btn-primary btn-sm btn-apply" data-action="goto-tracker" data-id="${escapeHtml(item.id)}">View in Tracker</button>`
              : `<button type="button" class="btn btn-primary btn-sm btn-apply" data-action="apply" data-id="${escapeHtml(item.id)}">Apply Now</button>`
          }
          <button
            type="button"
            class="bookmark-btn ${isSaved ? 'saved' : ''}"
            data-action="bookmark"
            data-id="${escapeHtml(item.id)}"
            aria-label="${isSaved ? 'Remove bookmark' : 'Bookmark internship'}"
            aria-pressed="${isSaved ? 'true' : 'false'}"
            title="${isSaved ? 'Saved' : 'Save role'}"
          >
            <svg class="icon" viewBox="0 0 24 24" fill="${isSaved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
            </svg>
          </button>
        </div>
      </article>
    `;
  }

  function resetDiscoverFilters() {
    filters.search = '';
    filters.track = 'All';
    filters.mode = 'All';
    filters.minMatch = 0;
    filters.minStipend = 0;
    filters.sortBy = 'match';
    filters.ppoOnly = false;
    filters.bookmarkedOnly = false;

    document.getElementById('search-input').value = '';
    document.getElementById('clear-search-btn').classList.add('hidden');
    document.getElementById('filter-mode').value = 'All';
    document.getElementById('filter-min-match').value = '0';
    document.getElementById('filter-stipend').value = '0';
    document.getElementById('sort-by').value = 'match';
    document.getElementById('filter-ppo').checked = false;
    document.getElementById('filter-bookmarked').checked = false;

    renderDiscover();
  }

  // --------------------------------------------------------------------------
  // View 1B: Hackathons & Tech Events
  // --------------------------------------------------------------------------

  function getEnrichedEvents() {
    return Data.TECH_EVENTS.map((ev) => ({
      ...ev,
      fit: Engine.computeEventFit(state.profile, ev, state.learningPlan)
    }));
  }

  function renderEventTypePills() {
    const container = document.getElementById('event-type-pills');
    const types = ['All', ...Data.EVENT_TYPES];
    container.innerHTML = types
      .map((t) => {
        const active = eventFilters.type === t ? 'active' : '';
        return `<button type="button" class="pill-btn ${active}" data-event-type="${escapeHtml(t)}">${escapeHtml(t)}</button>`;
      })
      .join('');
  }

  function renderEvents() {
    renderEventTypePills();

    const q = eventFilters.search.trim().toLowerCase();
    const regs = state.eventRegistrations || {};
    const enriched = getEnrichedEvents();

    const filtered = enriched.filter((ev) => {
      if (eventFilters.type !== 'All' && ev.type !== eventFilters.type) return false;
      if (eventFilters.mode !== 'All' && ev.mode !== eventFilters.mode) return false;
      if (eventFilters.ppiOnly && !ev.ppiOpportunity) return false;
      if (eventFilters.savedOnly && !regs[ev.id]) return false;

      if (q) {
        const hay = [
          ev.title,
          ev.organizer,
          ev.type,
          ev.track,
          ev.location,
          ev.mode,
          ev.prizeOrPerks,
          ev.description,
          ...(ev.skills || [])
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (eventFilters.sortBy === 'deadline') {
        return daysUntil(a.registrationDeadline) - daysUntil(b.registrationDeadline);
      }
      if (eventFilters.sortBy === 'type') {
        return a.type.localeCompare(b.type) || b.fit.totalScore - a.fit.totalScore;
      }
      return b.fit.totalScore - a.fit.totalScore || daysUntil(a.registrationDeadline) - daysUntil(b.registrationDeadline);
    });

    document.getElementById('events-results-count').textContent = `Showing ${filtered.length} of ${enriched.length} events`;

    const grid = document.getElementById('events-grid');
    const empty = document.getElementById('events-empty');

    if (filtered.length === 0) {
      grid.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }

    empty.classList.add('hidden');
    grid.innerHTML = filtered.map((ev) => renderEventCard(ev, regs[ev.id])).join('');
  }

  function renderEventCard(ev, regStatus) {
    const f = ev.fit;
    const isRegistered = regStatus === 'Registered';
    const isInterested = regStatus === 'Interested';

    const skillChips = (ev.skills || []).slice(0, 5).map((s) => {
      const isMatched = f.matchedSkills.includes(s);
      const isLearning = f.learningMatchSkills.includes(s);
      const cls = isMatched ? 'skill-matched' : isLearning ? 'skill-adjacent' : 'skill-missing';
      const prefix = isMatched ? '✓ ' : isLearning ? '★ ' : '';
      return `<span class="skill-chip ${cls}">${prefix}${escapeHtml(s)}</span>`;
    }).join('');

    return `
      <article class="intern-card" data-event-id="${escapeHtml(ev.id)}">
        <div class="card-top">
          <div class="company-row">
            <div class="company-logo event-badge-icon">${escapeHtml(ev.type.slice(0, 2).toUpperCase())}</div>
            <div class="role-heading">
              <h3 class="role-title">${escapeHtml(ev.title)}</h3>
              <div class="company-sub">${escapeHtml(ev.organizer)} · ${escapeHtml(ev.location)} (${escapeHtml(ev.mode)})</div>
            </div>
          </div>
          <div class="match-badge ${f.tierClass}" title="Campus Profile Skill Fit">
            <span class="score-num">${f.totalScore}%</span>
            <span class="score-lbl">Fit</span>
          </div>
        </div>

        <div class="card-badges">
          <span class="tag-badge tag-campus">${escapeHtml(ev.type)}</span>
          <span class="tag-badge">${escapeHtml(ev.track)}</span>
          ${ev.verifiedWeb ? '<span class="tag-badge tag-official">Web Event</span>' : ''}
          ${ev.ppiOpportunity ? '<span class="tag-badge tag-ppo">PPI / Internship Track</span>' : ''}
          ${regStatus ? `<span class="tag-badge tag-applied">${escapeHtml(regStatus)}</span>` : ''}
        </div>

        <div class="card-meta-grid">
          <div class="meta-item">
            <span class="meta-label">Event Date</span>
            <span class="meta-val">${escapeHtml(ev.dateRange)}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Reg. Deadline</span>
            <span class="meta-val">${escapeHtml(formatDeadline(ev.registrationDeadline))}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Team Size</span>
            <span class="meta-val">${escapeHtml(ev.teamSize)}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Entry Fee</span>
            <span class="meta-val">${escapeHtml(ev.fee)}</span>
          </div>
        </div>

        <div class="event-perks-line">${escapeHtml(ev.prizeOrPerks)}</div>

        <div class="skill-chip-row">${skillChips}</div>

        <div class="match-tip">${escapeHtml(f.tip)}</div>

        <div class="card-actions">
          <button type="button" class="btn btn-secondary btn-sm btn-details" data-event-action="details" data-id="${escapeHtml(ev.id)}">
            Agenda &amp; Fit
          </button>
          <button
            type="button"
            class="btn ${isRegistered ? 'btn-secondary' : 'btn-primary'} btn-sm btn-apply"
            data-event-action="rsvp"
            data-id="${escapeHtml(ev.id)}"
          >
            ${isRegistered ? 'Registered ✓' : 'RSVP / Register'}
          </button>
          <button
            type="button"
            class="bookmark-btn ${isInterested || isRegistered ? 'saved' : ''}"
            data-event-action="save"
            data-id="${escapeHtml(ev.id)}"
            aria-label="${regStatus ? 'Remove saved event' : 'Save event'}"
            aria-pressed="${regStatus ? 'true' : 'false'}"
            title="${regStatus ? regStatus : 'Save event'}"
          >
            <svg class="icon" viewBox="0 0 24 24" fill="${regStatus ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
            </svg>
          </button>
        </div>
      </article>
    `;
  }

  function resetEventFilters() {
    eventFilters.search = '';
    eventFilters.type = 'All';
    eventFilters.mode = 'All';
    eventFilters.sortBy = 'fit';
    eventFilters.ppiOnly = false;
    eventFilters.savedOnly = false;

    const sInput = document.getElementById('events-search-input');
    if (sInput) sInput.value = '';
    const clr = document.getElementById('events-clear-search-btn');
    if (clr) clr.classList.add('hidden');
    const modeSel = document.getElementById('events-filter-mode');
    if (modeSel) modeSel.value = 'All';
    const sortSel = document.getElementById('events-sort-by');
    if (sortSel) sortSel.value = 'fit';
    const ppiCb = document.getElementById('events-filter-ppi');
    if (ppiCb) ppiCb.checked = false;
    const savedCb = document.getElementById('events-filter-saved');
    if (savedCb) savedCb.checked = false;

    renderEvents();
  }

  function setEventRegistration(eventId, statusOrNull) {
    if (!state.eventRegistrations || typeof state.eventRegistrations !== 'object') {
      state.eventRegistrations = {};
    }
    if (statusOrNull === null) {
      delete state.eventRegistrations[eventId];
    } else {
      state.eventRegistrations[eventId] = statusOrNull;
    }
    Storage.saveEventRegistrations(state.eventRegistrations);
    renderHeaderAndHero();
    if (state.activeView === 'events') renderEvents();
  }

  function openEventDetailsModal(eventId) {
    const ev = Data.TECH_EVENTS.find((item) => item.id === eventId);
    if (!ev) return;

    const f = Engine.computeEventFit(state.profile, ev, state.learningPlan);
    const regStatus = (state.eventRegistrations || {})[ev.id] || null;

    document.getElementById('event-details-meta').textContent = `${ev.organizer} · ${ev.type} · ${ev.location} (${ev.mode})`;
    document.getElementById('event-details-title').textContent = ev.title;

    document.getElementById('event-details-body').innerHTML = `
      <div class="apply-match-strip">
        <span>Campus Skill Fit: <strong>${f.totalScore}%</strong></span>
        <span>${escapeHtml(ev.dateRange)} · ${escapeHtml(ev.fee)}</span>
      </div>

      <p class="mt-md">${escapeHtml(ev.description)}</p>

      <div class="card-meta-grid mt-md">
        <div class="meta-item">
          <span class="meta-label">Perks &amp; Prizes</span>
          <span class="meta-val">${escapeHtml(ev.prizeOrPerks)}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Team Format</span>
          <span class="meta-val">${escapeHtml(ev.teamSize)}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Registration Deadline</span>
          <span class="meta-val">${escapeHtml(ev.registrationDeadline)} (${escapeHtml(formatDeadline(ev.registrationDeadline))})</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Your Status</span>
          <span class="meta-val">${escapeHtml(regStatus || 'Not Registered')}</span>
        </div>
      </div>

      <h4 class="mt-md">Relevant Skills &amp; Tracks</h4>
      <div class="skill-chip-row mt-xs">
        ${(ev.skills || []).map((s) => {
          const matched = f.matchedSkills.includes(s);
          const inPlan = f.learningMatchSkills.includes(s);
          const cls = matched ? 'skill-matched' : inPlan ? 'skill-adjacent' : 'skill-missing';
          const lbl = matched ? `✓ ${s}` : inPlan ? `★ Learning Plan: ${s}` : s;
          return `<span class="skill-chip ${cls}">${escapeHtml(lbl)}</span>`;
        }).join('')}
      </div>

      <h4 class="mt-md">Event Highlights &amp; Agenda</h4>
      <ul class="eligibility-list">
        ${(ev.highlights || []).map((h) => `<li>${escapeHtml(h)}</li>`).join('')}
      </ul>
    `;

    document.getElementById('event-details-footer').innerHTML = `
      ${ev.sourceUrl ? `<a href="${escapeHtml(ev.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-sm">Official Platform ↗</a>` : ''}
      ${
        regStatus
          ? `<button type="button" class="btn btn-danger-ghost" data-event-modal-status="remove" data-id="${escapeHtml(ev.id)}">Remove RSVP</button>`
          : `<button type="button" class="btn btn-secondary" data-event-modal-status="Interested" data-id="${escapeHtml(ev.id)}">Mark Interested</button>`
      }
      <button type="button" class="btn btn-primary" data-event-modal-status="Registered" data-id="${escapeHtml(ev.id)}">
        ${regStatus === 'Registered' ? 'Registered ✓' : 'Confirm RSVP / Register'}
      </button>
    `;

    openModal('modal-event-details');
  }

  // --------------------------------------------------------------------------
  // View 1C: Instagram-style Campus Feed
  // --------------------------------------------------------------------------

  function isFollowingCreator(creatorId) {
    return (state.following || []).includes(creatorId);
  }

  function toggleFollowCreator(creatorId) {
    if (!Array.isArray(state.following)) state.following = [];
    const idx = state.following.indexOf(creatorId);
    const creator = (Data.CAMPUS_CREATORS || []).find((c) => c.id === creatorId);
    if (idx === -1) {
      state.following.push(creatorId);
      showToast(creator ? `Following ${creator.name}` : 'Followed creator');
    } else {
      state.following.splice(idx, 1);
      showToast(creator ? `Unfollowed ${creator.name}` : 'Unfollowed creator');
    }
    Storage.saveFollowing(state.following);
    renderFeed();
  }

  function renderFeed() {
    const creditsEl = document.getElementById('feed-credits-val');
    if (creditsEl) creditsEl.textContent = String(state.credits != null ? state.credits : 10);

    const followingSummary = document.getElementById('feed-following-summary');
    if (followingSummary) {
      followingSummary.textContent = `Following ${(state.following || []).length} campus builders`;
    }

    // Stories Strip
    const storiesEl = document.getElementById('feed-stories-strip');
    const p = state.profile;
    const myStoryActive = feedFilters.creatorId === 'me' ? 'story-selected' : '';
    const storiesHtml = [
      `<button type="button" class="story-item ${myStoryActive}" data-feed-story="me">
        <span class="story-ring story-ring-me"><span class="story-avatar" style="background: linear-gradient(135deg, var(--primary), var(--accent))">${escapeHtml(getInitials(p.name))}</span></span>
        <span class="story-name">Your Posts</span>
      </button>`,
      ...(Data.CAMPUS_CREATORS || []).map((c) => {
        const active = feedFilters.creatorId === c.id ? 'story-selected' : '';
        const followed = isFollowingCreator(c.id);
        return `
          <button type="button" class="story-item ${active}" data-feed-story="${escapeHtml(c.id)}">
            <span class="story-ring ${followed ? 'story-ring-followed' : ''}"><span class="story-avatar" style="background: ${escapeHtml(c.accent)}">${escapeHtml(c.initials)}</span></span>
            <span class="story-name">${escapeHtml(c.name.split(' ')[0])}</span>
          </button>
        `;
      })
    ].join('');
    storiesEl.innerHTML = storiesHtml;

    // Creators Sidebar
    const creatorsEl = document.getElementById('feed-creators-list');
    creatorsEl.innerHTML = (Data.CAMPUS_CREATORS || []).map((c) => {
      const following = isFollowingCreator(c.id);
      const count = c.followersBase + (following ? 1 : 0);
      return `
        <div class="creator-row">
          <div class="creator-avatar-sm" style="background: ${escapeHtml(c.accent)}">${escapeHtml(c.initials)}</div>
          <div class="creator-info">
            <div class="creator-name-line">
              <strong>${escapeHtml(c.name)}</strong>
              ${c.verified ? '<span class="verified-dot" title="Verified Campus Builder">✓</span>' : ''}
            </div>
            <div class="creator-sub">${escapeHtml(c.handle)} · ${count} followers</div>
            <div class="creator-role">${escapeHtml(c.college)}</div>
          </div>
          <button
            type="button"
            class="btn ${following ? 'btn-secondary' : 'btn-primary'} btn-xs"
            data-toggle-follow="${escapeHtml(c.id)}"
          >
            ${following ? 'Following' : 'Follow'}
          </button>
        </div>
      `;
    }).join('');

    // Active filter tabs
    document.querySelectorAll('[data-feed-filter]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-feed-filter') === feedFilters.tab);
    });

    const creatorBar = document.getElementById('feed-active-creator-bar');
    const creatorLabel = document.getElementById('feed-active-creator-label');
    if (feedFilters.creatorId) {
      let label = 'Your Posts';
      if (feedFilters.creatorId !== 'me') {
        const found = (Data.CAMPUS_CREATORS || []).find((c) => c.id === feedFilters.creatorId);
        label = found ? `${found.name} (${found.handle})` : 'Selected Creator';
      }
      creatorLabel.textContent = `Filtering posts by: ${label}`;
      creatorBar.classList.remove('hidden');
    } else {
      creatorBar.classList.add('hidden');
    }

    // Filter posts
    const q = feedFilters.search.trim().toLowerCase();
    const posts = (state.feedPosts || []).filter((post) => {
      if (feedFilters.creatorId && post.authorId !== feedFilters.creatorId) return false;
      if (feedFilters.tab === 'following' && post.authorId !== 'me' && !isFollowingCreator(post.authorId)) return false;
      if (feedFilters.tab === 'saved' && !post.savedByMe) return false;
      if (q) {
        const hay = [post.authorName, post.authorHandle, post.tag, post.caption, post.bannerTitle, post.bannerSubtitle].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const listEl = document.getElementById('feed-posts-list');
    const emptyEl = document.getElementById('feed-empty');

    if (posts.length === 0) {
      listEl.innerHTML = '';
      emptyEl.classList.remove('hidden');
      return;
    }

    emptyEl.classList.add('hidden');
    listEl.innerHTML = posts.map((post) => renderFeedPostCard(post)).join('');
  }

  function renderFeedPostCard(post) {
    const isMe = post.authorId === 'me';
    const following = !isMe && isFollowingCreator(post.authorId);
    const commentsOpen = feedFilters.openComments.has(post.id);
    const comments = post.comments || [];

    const mediaHtml = post.imageDataUrl
      ? `<div class="feed-media-img-wrap"><img src="${post.imageDataUrl}" alt="${escapeHtml(post.bannerTitle || 'Campus post image')}" class="feed-media-img" /></div>`
      : `<div class="feed-media-banner" style="background: ${escapeHtml(post.bannerGradient || 'linear-gradient(135deg, #4f46e5, #0ea5e9)')}">
          <span class="feed-banner-tag">${escapeHtml(post.tag)}</span>
          <h4 class="feed-banner-title">${escapeHtml(post.bannerTitle)}</h4>
          ${post.bannerSubtitle ? `<p class="feed-banner-sub">${escapeHtml(post.bannerSubtitle)}</p>` : ''}
        </div>`;

    return `
      <article class="feed-card" data-post-id="${escapeHtml(post.id)}">
        <div class="feed-card-header">
          <div class="feed-author-wrap">
            <div class="creator-avatar-sm" style="background: ${escapeHtml(post.authorAccent || '#4f46e5')}">${escapeHtml(post.authorInitials || 'CS')}</div>
            <div>
              <div class="feed-author-name">
                <strong>${escapeHtml(post.authorName)}</strong>
                <span class="feed-handle">${escapeHtml(post.authorHandle || '')}</span>
                ${post.boosted ? '<span class="tag-badge tag-ppo">⚡ Featured</span>' : ''}
              </div>
              <div class="feed-author-meta">${escapeHtml(post.authorMeta || '')} · ${escapeHtml(post.createdAt || 'Just now')}</div>
            </div>
          </div>
          <div class="feed-header-actions">
            ${
              isMe
                ? `<button type="button" class="btn btn-danger-ghost btn-xs" data-post-delete="${escapeHtml(post.id)}">Delete</button>`
                : `<button type="button" class="btn ${following ? 'btn-secondary' : 'btn-primary'} btn-xs" data-toggle-follow="${escapeHtml(post.authorId)}">${following ? 'Following' : 'Follow'}</button>`
            }
          </div>
        </div>

        ${mediaHtml}

        <div class="feed-actions-bar">
          <div class="feed-actions-left">
            <button type="button" class="feed-icon-btn ${post.likedByMe ? 'liked' : ''}" data-post-like="${escapeHtml(post.id)}" aria-pressed="${post.likedByMe ? 'true' : 'false'}">
              <svg class="icon" viewBox="0 0 24 24" fill="${post.likedByMe ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
              <span>${Number(post.likes || 0)}</span>
            </button>
            <button type="button" class="feed-icon-btn" data-post-comments="${escapeHtml(post.id)}">
              <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
              <span>${comments.length}</span>
            </button>
            ${
              !post.boosted
                ? `<button type="button" class="btn btn-ghost btn-xs" data-post-boost="${escapeHtml(post.id)}" title="Highlight post using 2 Free Credits">⚡ Boost (2 cr)</button>`
                : ''
            }
            ${
              post.projectUrl
                ? `<a href="${escapeHtml(post.projectUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-xs">Project Link ↗</a>`
                : ''
            }
          </div>
          <button type="button" class="bookmark-btn ${post.savedByMe ? 'saved' : ''}" data-post-save="${escapeHtml(post.id)}" aria-label="Save post" aria-pressed="${post.savedByMe ? 'true' : 'false'}">
            <svg class="icon" viewBox="0 0 24 24" fill="${post.savedByMe ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
          </button>
        </div>

        <div class="feed-caption">
          <strong>${escapeHtml(post.authorHandle || post.authorName)}</strong> ${escapeHtml(post.caption)}
        </div>

        <div class="feed-comments-drawer ${commentsOpen ? '' : 'hidden'}">
          <div class="feed-comments-list">
            ${
              comments.length === 0
                ? '<div class="panel-sub">No comments yet — start the conversation!</div>'
                : comments.map((c) => `
                  <div class="feed-comment-item">
                    <strong>${escapeHtml(c.author)}</strong> ${escapeHtml(c.text)} <span class="comment-time">${escapeHtml(c.time)}</span>
                  </div>
                `).join('')
            }
          </div>
          <form class="inline-add-form feed-comment-form" data-comment-form="${escapeHtml(post.id)}">
            <input type="text" class="form-input" placeholder="Write a comment..." required aria-label="Add comment" />
            <button type="submit" class="btn btn-secondary btn-sm">Post</button>
          </form>
        </div>
      </article>
    `;
  }

  function resizeImageToDataUrl(file, callback) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 720;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        callback(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = () => callback('');
      img.src = reader.result;
    };
    reader.onerror = () => callback('');
    reader.readAsDataURL(file);
  }

  // --------------------------------------------------------------------------
  // Modals: Details, Quick Apply, Custom External App
  // --------------------------------------------------------------------------

  function openModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.remove('hidden');
  }

  function closeModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.add('hidden');
  }

  function openDetailsModal(internshipId) {
    const item = Data.INTERNSHIPS.find((i) => i.id === internshipId);
    if (!item) return;

    const m = Engine.computeMatch(state.profile, item);
    const isSaved = state.bookmarks.includes(item.id);
    const tracked = getApplicationByInternshipId(item.id);

    document.getElementById('details-company-meta').textContent = `${item.company} · ${item.track} · ${item.location} (${item.mode})`;
    document.getElementById('details-modal-title').textContent = item.title;

    const missingActions = m.missingRequired.concat(m.missingBonus).slice(0, 4).map((skill) => {
      const inPlan = state.learningPlan.some((p) => p.skill.toLowerCase() === skill.toLowerCase());
      return `
        <button type="button" class="selectable-chip" data-plan-skill="${escapeHtml(skill)}" ${inPlan ? 'disabled' : ''}>
          ${inPlan ? '✓ In Learning Plan: ' : '+ Add to Learning Plan: '}${escapeHtml(skill)}
        </button>
      `;
    }).join('');

    document.getElementById('details-modal-body').innerHTML = `
      <div class="apply-match-strip">
        <span>Overall AI Fit: <strong>${m.totalScore}% (${escapeHtml(m.tier)})</strong></span>
        <span>${formatInr(item.stipend)}/mo · ${escapeHtml(item.duration)}</span>
      </div>

      <p class="mt-md">${escapeHtml(item.description)}</p>

      <h4 class="mt-md">Explainable Score Breakdown</h4>
      <div class="breakdown-grid">
        <div class="breakdown-card">
          <div class="breakdown-top"><span>Skills Overlap (55%)</span><span>${m.breakdown.skills}%</span></div>
          <div class="progress-track"><div class="progress-fill" style="width:${m.breakdown.skills}%"></div></div>
        </div>
        <div class="breakdown-card">
          <div class="breakdown-top"><span>Track Alignment (18%)</span><span>${m.breakdown.track}%</span></div>
          <div class="progress-track"><div class="progress-fill" style="width:${m.breakdown.track}%"></div></div>
        </div>
        <div class="breakdown-card">
          <div class="breakdown-top"><span>Mode &amp; City Fit (12%)</span><span>${m.breakdown.mode}%</span></div>
          <div class="progress-track"><div class="progress-fill" style="width:${m.breakdown.mode}%"></div></div>
        </div>
        <div class="breakdown-card">
          <div class="breakdown-top"><span>Eligibility &amp; Stipend (15%)</span><span>${m.breakdown.eligibility}%</span></div>
          <div class="progress-track"><div class="progress-fill" style="width:${m.breakdown.eligibility}%"></div></div>
        </div>
      </div>

      <h4 class="mt-md">Skills Analysis</h4>
      <div class="skill-chip-row mt-xs">
        ${m.matchedRequired.map((s) => `<span class="skill-chip skill-matched">✓ Required: ${escapeHtml(s)}</span>`).join('')}
        ${m.matchedBonus.map((s) => `<span class="skill-chip skill-matched">✓ Bonus: ${escapeHtml(s)}</span>`).join('')}
        ${m.adjacentRequired.map((a) => `<span class="skill-chip skill-adjacent">~ Transferable: ${escapeHtml(a.skill)} (via ${escapeHtml(a.via)})</span>`).join('')}
        ${m.missingRequired.map((s) => `<span class="skill-chip skill-missing">Missing Required: ${escapeHtml(s)}</span>`).join('')}
        ${m.missingBonus.map((s) => `<span class="skill-chip skill-missing">Missing Bonus: ${escapeHtml(s)}</span>`).join('')}
      </div>
      ${missingActions ? `<div class="chip-row mt-sm">${missingActions}</div>` : ''}

      <h4 class="mt-md">Campus Eligibility &amp; Deliverables</h4>
      <ul class="eligibility-list">
        ${m.eligibilityNotes.map((n) => `<li>${escapeHtml(n)}</li>`).join('')}
        ${(item.deliverables || []).map((d) => `<li>${escapeHtml(d)}</li>`).join('')}
      </ul>
    `;

    document.getElementById('details-modal-footer').innerHTML = `
      ${item.sourceUrl ? `<a href="${escapeHtml(item.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-sm">Official Portal ↗</a>` : ''}
      <button type="button" class="btn btn-secondary" data-modal-bookmark="${escapeHtml(item.id)}">
        ${isSaved ? 'Saved ★' : 'Bookmark Role'}
      </button>
      ${
        tracked
          ? `<button type="button" class="btn btn-primary" data-modal-goto-tracker="1">Tracked (${escapeHtml(tracked.status)})</button>`
          : `<button type="button" class="btn btn-primary" data-modal-apply="${escapeHtml(item.id)}">Apply with AI Pitch</button>`
      }
    `;

    openModal('modal-details');
  }

  function openApplyModal(internshipId) {
    const item = Data.INTERNSHIPS.find((i) => i.id === internshipId);
    if (!item) return;

    activeApplyInternshipId = internshipId;
    const match = Engine.computeMatch(state.profile, item);
    const pitch = Engine.generateTailoredPitch(state.profile, item, match);

    document.getElementById('apply-company-meta').textContent = `${item.company} · ${item.location} (${item.mode})`;
    document.getElementById('apply-modal-title').textContent = `Apply: ${item.title}`;
    document.getElementById('apply-match-strip').innerHTML = `
      <span>Your Match Score: <strong>${match.totalScore}% (${escapeHtml(match.tier)})</strong></span>
      <span>${match.matchedRequired.length}/${item.requiredSkills.length} required skills matched</span>
    `;
    document.getElementById('apply-pitch').value = pitch;
    document.getElementById('apply-portfolio').value = state.profile.portfolioUrl || '';
    document.getElementById('apply-availability').value = state.profile.availability || item.duration;
    document.getElementById('apply-notes').value = '';

    openModal('modal-apply');
  }

  // --------------------------------------------------------------------------
  // View 2: Application Tracker
  // --------------------------------------------------------------------------

  function renderPipelineStats() {
    const counts = {
      Total: state.applications.length,
      Applied: 0,
      Shortlisted: 0,
      Interview: 0,
      Offer: 0
    };
    state.applications.forEach((a) => {
      if (Object.prototype.hasOwnProperty.call(counts, a.status)) {
        counts[a.status] += 1;
      }
    });

    const el = document.getElementById('pipeline-stats');
    el.innerHTML = Object.keys(counts)
      .map((label) => `
        <div class="pipeline-stat-card">
          <div class="pipeline-stat-label">${escapeHtml(label)}</div>
          <div class="pipeline-stat-val">${counts[label]}</div>
        </div>
      `)
      .join('');
  }

  function renderTrackerStatusTabs() {
    const tabs = ['All', ...STATUS_FLOW];
    const container = document.getElementById('tracker-status-tabs');
    container.innerHTML = tabs
      .map((status) => {
        const count = status === 'All'
          ? state.applications.length
          : state.applications.filter((a) => a.status === status).length;
        const active = trackerFilters.status === status ? 'active' : '';
        return `<button type="button" class="pill-btn ${active}" data-tracker-status="${escapeHtml(status)}">${escapeHtml(status)} (${count})</button>`;
      })
      .join('');
  }

  function renderTracker() {
    renderPipelineStats();
    renderTrackerStatusTabs();

    const q = trackerFilters.search.trim().toLowerCase();
    const list = state.applications.filter((app) => {
      if (trackerFilters.status !== 'All' && app.status !== trackerFilters.status) return false;
      if (q) {
        const hay = [app.company, app.role, app.location, app.notes, app.status].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const container = document.getElementById('tracker-list');
    const empty = document.getElementById('tracker-empty');

    if (list.length === 0) {
      container.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }

    empty.classList.add('hidden');
    container.innerHTML = list.map((app) => renderTrackerItem(app)).join('');
  }

  function renderTrackerItem(app) {
    const linked = app.internshipId
      ? Data.INTERNSHIPS.find((i) => i.id === app.internshipId)
      : null;
    const matchBadge = linked
      ? `<span class="tag-badge tag-campus">${Engine.computeMatch(state.profile, linked).totalScore}% Match</span>`
      : `<span class="tag-badge">External Role</span>`;

    const currentIdx = ADVANCE_SEQUENCE.indexOf(app.status);
    const canAdvance = currentIdx !== -1 && currentIdx < ADVANCE_SEQUENCE.length - 1;
    const nextStage = canAdvance ? ADVANCE_SEQUENCE[currentIdx + 1] : null;
    const pitchExpanded = trackerFilters.expandedPitches.has(app.id);

    return `
      <article class="tracker-item" data-app-id="${escapeHtml(app.id)}">
        <div class="tracker-item-main">
          <div class="tracker-title-row">
            <h3>${escapeHtml(app.role)}</h3>
            <span class="status-pill status-${escapeHtml(app.status)}">${escapeHtml(app.status)}</span>
            ${matchBadge}
          </div>
          <div class="tracker-meta">
            <strong>${escapeHtml(app.company)}</strong> · ${escapeHtml(app.location || 'India')} (${escapeHtml(app.mode || 'Hybrid')}) · ${formatInr(app.stipend)}/mo · Applied ${escapeHtml(app.appliedDate || 'Today')}
          </div>
          <div class="tracker-notes-row">
            <input
              type="text"
              class="form-input tracker-notes-input"
              data-app-notes="${escapeHtml(app.id)}"
              value="${escapeHtml(app.notes || '')}"
              placeholder="Add interview prep notes or recruiter contact..."
              aria-label="Application notes for ${escapeHtml(app.company)}"
            />
            <input
              type="date"
              class="form-input tracker-date-input"
              data-app-date="${escapeHtml(app.id)}"
              value="${escapeHtml(app.interviewDate || '')}"
              title="Interview / follow-up date"
              aria-label="Interview date for ${escapeHtml(app.company)}"
            />
          </div>
          ${
            pitchExpanded && app.pitch
              ? `<div class="match-tip mt-sm"><strong>Saved Pitch:</strong> ${escapeHtml(app.pitch)}</div>`
              : ''
          }
        </div>

        <div class="tracker-stage-col">
          <label class="mini-label" for="status-select-${escapeHtml(app.id)}">Stage</label>
          <select id="status-select-${escapeHtml(app.id)}" class="form-select" data-app-status="${escapeHtml(app.id)}">
            ${STATUS_FLOW.map((st) => `<option value="${escapeHtml(st)}" ${app.status === st ? 'selected' : ''}>${escapeHtml(st)}</option>`).join('')}
          </select>
        </div>

        <div class="tracker-actions-col">
          ${canAdvance ? `<button type="button" class="btn btn-secondary btn-sm" data-app-advance="${escapeHtml(app.id)}">Move to ${escapeHtml(nextStage)} →</button>` : ''}
          ${app.pitch ? `<button type="button" class="btn btn-ghost btn-sm" data-app-toggle-pitch="${escapeHtml(app.id)}">${pitchExpanded ? 'Hide Pitch' : 'View Pitch'}</button>` : ''}
          ${linked ? `<button type="button" class="btn btn-ghost btn-sm" data-action="details" data-id="${escapeHtml(linked.id)}">Role Details</button>` : ''}
          <button type="button" class="btn btn-danger-ghost btn-sm" data-app-delete="${escapeHtml(app.id)}">Remove</button>
        </div>
      </article>
    `;
  }

  function exportTrackerCsv() {
    if (state.applications.length === 0) {
      showToast('No applications to export.');
      return;
    }
    const headers = ['Company', 'Role', 'Location', 'Mode', 'Stipend', 'Status', 'Applied Date', 'Interview Date', 'Notes'];
    const rows = state.applications.map((a) => [
      a.company, a.role, a.location, a.mode, a.stipend, a.status, a.appliedDate, a.interviewDate, a.notes
    ].map((cell) => '"' + String(cell == null ? '' : cell).replace(/"/g, '""') + '"').join(','));

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'internmatch-applications.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('Exported application tracker to CSV.');
  }

  // --------------------------------------------------------------------------
  // View 3: Skill Insights & Readiness
  // --------------------------------------------------------------------------

  function renderInsights() {
    const gaps = Engine.analyzeSkillGaps(state.profile, Data.INTERNSHIPS);
    const impactContainer = document.getElementById('skill-impact-list');

    if (gaps.length === 0) {
      impactContainer.innerHTML = `<p class="panel-sub">Great coverage! Your current skills already match the primary skills across our campus listings.</p>`;
    } else {
      impactContainer.innerHTML = gaps.map((g) => {
        const inPlan = state.learningPlan.some((p) => p.skill.toLowerCase() === g.skill.toLowerCase());
        return `
          <div class="impact-row">
            <div class="impact-info">
              <div class="impact-title">${escapeHtml(g.skill)} <span class="impact-boost">+${g.avgBoost}% avg match</span></div>
              <div class="impact-meta">Improves ${g.rolesImpacted} roles${g.newlyStrongCount > 0 ? ` · unlocks ${g.newlyStrongCount} new 75%+ matches` : ''}</div>
            </div>
            <div class="impact-actions">
              <button type="button" class="btn btn-secondary btn-xs" data-learn-add="${escapeHtml(g.skill)}" ${inPlan ? 'disabled' : ''}>
                ${inPlan ? 'In Plan ✓' : '+ Learning Plan'}
              </button>
              <button type="button" class="btn btn-primary btn-xs" data-profile-add-skill="${escapeHtml(g.skill)}">
                + I Know This
              </button>
            </div>
          </div>
        `;
      }).join('');
    }

    const planList = document.getElementById('learning-plan-list');
    if (state.learningPlan.length === 0) {
      planList.innerHTML = `<p class="panel-sub mt-sm">No skills queued yet. Add a high-impact skill from the left panel.</p>`;
    } else {
      planList.innerHTML = state.learningPlan.map((item, idx) => `
        <div class="plan-item">
          <label class="check-label ${item.completed ? 'done' : ''}">
            <input type="checkbox" data-plan-toggle="${idx}" ${item.completed ? 'checked' : ''} />
            <span>${escapeHtml(item.skill)}</span>
          </label>
          <div class="impact-actions">
            ${!item.completed ? `<button type="button" class="btn btn-ghost btn-xs" data-plan-complete-add="${idx}">Mark Learned</button>` : ''}
            <button type="button" class="btn btn-danger-ghost btn-xs" data-plan-remove="${idx}" aria-label="Remove ${escapeHtml(item.skill)}">&times;</button>
          </div>
        </div>
      `).join('');
    }

    const doneCount = state.readiness.filter((r) => r.done).length;
    const totalCount = state.readiness.length;
    const pct = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;

    document.getElementById('readiness-progress-text').textContent = `${doneCount} of ${totalCount} completed (${pct}%)`;
    document.getElementById('readiness-progress-bar').style.width = `${pct}%`;

    document.getElementById('readiness-checklist').innerHTML = state.readiness.map((r) => `
      <div class="check-item">
        <label class="check-label ${r.done ? 'done' : ''}">
          <input type="checkbox" data-readiness-id="${escapeHtml(r.id)}" ${r.done ? 'checked' : ''} />
          <span>${escapeHtml(r.label)}</span>
        </label>
      </div>
    `).join('');
  }

  // --------------------------------------------------------------------------
  // View 4: Campus Profile
  // --------------------------------------------------------------------------

  function renderProfile() {
    const p = state.profile;
    document.getElementById('prof-name').value = p.name || '';
    document.getElementById('prof-college').value = p.college || '';
    document.getElementById('prof-degree').value = p.degree || '';
    document.getElementById('prof-grad-year').value = String(p.gradYear || 2027);
    document.getElementById('prof-cgpa').value = p.cgpa != null ? String(p.cgpa) : '8.0';
    document.getElementById('prof-city').value = p.city || '';
    document.getElementById('prof-mode').value = p.preferredMode || 'Hybrid';
    document.getElementById('prof-stipend').value = String(p.minStipend || 0);
    document.getElementById('prof-availability').value = p.availability || '';
    document.getElementById('prof-portfolio').value = p.portfolioUrl || '';
    document.getElementById('prof-highlight').value = p.highlight || '';

    renderProfileSkillChips();
    renderProfileTrackChips();
    document.getElementById('profile-strength-val').textContent = computeProfileStrength(p) + '%';
  }

  function renderProfileSkillChips() {
    const skills = state.profile.skills || [];
    const box = document.getElementById('profile-skills-list');
    if (skills.length === 0) {
      box.innerHTML = `<span class="panel-sub">No skills added yet — add skills below to calibrate your match score.</span>`;
    } else {
      box.innerHTML = skills.map((s) => `
        <span class="removable-skill">
          ${escapeHtml(s)}
          <button type="button" data-remove-skill="${escapeHtml(s)}" aria-label="Remove ${escapeHtml(s)}">&times;</button>
        </span>
      `).join('');
    }

    const lowerSet = new Set(skills.map((s) => s.toLowerCase()));
    document.getElementById('quick-skills-chips').innerHTML = QUICK_SKILLS.map((s) => {
      const has = lowerSet.has(s.toLowerCase());
      return `<button type="button" class="selectable-chip ${has ? 'selected' : ''}" data-toggle-quick-skill="${escapeHtml(s)}">${has ? '✓ ' : '+ '}${escapeHtml(s)}</button>`;
    }).join('');
  }

  function renderProfileTrackChips() {
    const selected = state.profile.preferredTracks || [];
    document.getElementById('profile-tracks-chips').innerHTML = Data.TRACK_LIST.map((track) => {
      const isSel = selected.includes(track);
      return `<button type="button" class="selectable-chip ${isSel ? 'selected' : ''}" data-toggle-track="${escapeHtml(track)}">${escapeHtml(track)}</button>`;
    }).join('');
  }

  function addProfileSkill(rawSkill, silent) {
    const skill = String(rawSkill || '').trim();
    if (!skill) return false;
    const exists = (state.profile.skills || []).some((s) => s.toLowerCase() === skill.toLowerCase());
    if (exists) {
      if (!silent) showToast(`${skill} is already in your profile.`);
      return false;
    }
    state.profile.skills.push(skill);
    Storage.saveProfile(state.profile);
    renderHeaderAndHero();
    if (state.activeView === 'profile') renderProfile();
    if (state.activeView === 'insights') renderInsights();
    if (state.activeView === 'discover') renderDiscover();
    if (!silent) showToast(`Added "${skill}" — match scores recalculated.`);
    return true;
  }

  function removeProfileSkill(skill) {
    state.profile.skills = (state.profile.skills || []).filter((s) => s.toLowerCase() !== skill.toLowerCase());
    Storage.saveProfile(state.profile);
    renderHeaderAndHero();
    renderProfile();
    showToast(`Removed "${skill}" from profile.`);
  }

  function addLearningSkill(rawSkill) {
    const skill = String(rawSkill || '').trim();
    if (!skill) return;
    const exists = state.learningPlan.some((p) => p.skill.toLowerCase() === skill.toLowerCase());
    if (exists) {
      showToast(`${skill} is already in your Learning Plan.`);
      return;
    }
    state.learningPlan.unshift({ skill, completed: false });
    Storage.saveLearningPlan(state.learningPlan);
    if (state.activeView === 'insights') renderInsights();
    showToast(`Added "${skill}" to Learning Plan.`);
  }

  function toggleBookmark(internshipId) {
    const idx = state.bookmarks.indexOf(internshipId);
    if (idx === -1) {
      state.bookmarks.push(internshipId);
      showToast('Internship bookmarked.');
    } else {
      state.bookmarks.splice(idx, 1);
      showToast('Removed from bookmarks.');
    }
    Storage.saveBookmarks(state.bookmarks);
    renderHeaderAndHero();
    if (state.activeView === 'discover') renderDiscover();
  }

  // --------------------------------------------------------------------------
  // Event Wiring
  // --------------------------------------------------------------------------

  function populateSkillDatalist() {
    const dl = document.getElementById('skill-catalog-datalist');
    dl.innerHTML = Data.SKILL_CATALOG.map((s) => `<option value="${escapeHtml(s)}"></option>`).join('');
  }

  function bindEvents() {
    // Global click delegation
    document.addEventListener('click', (e) => {
      const navBtn = e.target.closest('[data-nav]');
      if (navBtn) {
        setActiveView(navBtn.getAttribute('data-nav'));
        return;
      }

      const closeModalBtn = e.target.closest('[data-close-modal]');
      if (closeModalBtn) {
        closeModal(closeModalBtn.getAttribute('data-close-modal'));
        return;
      }

      if (e.target.classList.contains('modal-backdrop')) {
        e.target.classList.add('hidden');
        return;
      }

      // Discover track pills
      const trackBtn = e.target.closest('[data-track]');
      if (trackBtn) {
        filters.track = trackBtn.getAttribute('data-track');
        renderDiscover();
        return;
      }

      // Events type pills & card/modal actions
      const evTypeBtn = e.target.closest('[data-event-type]');
      if (evTypeBtn) {
        eventFilters.type = evTypeBtn.getAttribute('data-event-type');
        renderEvents();
        return;
      }

      const evActionBtn = e.target.closest('[data-event-action]');
      if (evActionBtn) {
        const action = evActionBtn.getAttribute('data-event-action');
        const id = evActionBtn.getAttribute('data-id');
        const ev = Data.TECH_EVENTS.find((item) => item.id === id);
        if (!ev) return;

        if (action === 'details') {
          openEventDetailsModal(id);
        } else if (action === 'rsvp') {
          const cur = (state.eventRegistrations || {})[id];
          if (cur === 'Registered') {
            setEventRegistration(id, null);
            showToast(`Cancelled registration for ${ev.title}.`);
          } else {
            setEventRegistration(id, 'Registered');
            showToast(`Registered for ${ev.title}!`);
          }
        } else if (action === 'save') {
          const cur = (state.eventRegistrations || {})[id];
          if (cur) {
            setEventRegistration(id, null);
            showToast(`Removed ${ev.title} from saved events.`);
          } else {
            setEventRegistration(id, 'Interested');
            showToast(`Saved ${ev.title} as Interested.`);
          }
        }
        return;
      }

      const evModalStatusBtn = e.target.closest('[data-event-modal-status]');
      if (evModalStatusBtn) {
        const id = evModalStatusBtn.getAttribute('data-id');
        const next = evModalStatusBtn.getAttribute('data-event-modal-status');
        const ev = Data.TECH_EVENTS.find((item) => item.id === id);
        if (next === 'remove') {
          setEventRegistration(id, null);
          showToast(ev ? `Removed RSVP for ${ev.title}.` : 'Removed RSVP.');
        } else {
          setEventRegistration(id, next);
          showToast(ev ? `${ev.title}: marked as ${next}.` : `Marked as ${next}.`);
        }
        openEventDetailsModal(id);
        return;
      }

      // Campus Feed interactions
      const feedFilterBtn = e.target.closest('[data-feed-filter]');
      if (feedFilterBtn) {
        feedFilters.tab = feedFilterBtn.getAttribute('data-feed-filter');
        renderFeed();
        return;
      }

      const storyBtn = e.target.closest('[data-feed-story]');
      if (storyBtn) {
        const cid = storyBtn.getAttribute('data-feed-story');
        feedFilters.creatorId = feedFilters.creatorId === cid ? null : cid;
        renderFeed();
        return;
      }

      const followBtn = e.target.closest('[data-toggle-follow]');
      if (followBtn) {
        toggleFollowCreator(followBtn.getAttribute('data-toggle-follow'));
        return;
      }

      const likeBtn = e.target.closest('[data-post-like]');
      if (likeBtn) {
        const pid = likeBtn.getAttribute('data-post-like');
        const post = (state.feedPosts || []).find((p) => p.id === pid);
        if (post) {
          post.likedByMe = !post.likedByMe;
          post.likes = Math.max(0, Number(post.likes || 0) + (post.likedByMe ? 1 : -1));
          Storage.saveFeedPosts(state.feedPosts);
          renderFeed();
        }
        return;
      }

      const savePostBtn = e.target.closest('[data-post-save]');
      if (savePostBtn) {
        const pid = savePostBtn.getAttribute('data-post-save');
        const post = (state.feedPosts || []).find((p) => p.id === pid);
        if (post) {
          post.savedByMe = !post.savedByMe;
          Storage.saveFeedPosts(state.feedPosts);
          renderFeed();
          showToast(post.savedByMe ? 'Post saved.' : 'Removed from saved posts.');
        }
        return;
      }

      const commentsBtn = e.target.closest('[data-post-comments]');
      if (commentsBtn) {
        const pid = commentsBtn.getAttribute('data-post-comments');
        if (feedFilters.openComments.has(pid)) feedFilters.openComments.delete(pid);
        else feedFilters.openComments.add(pid);
        renderFeed();
        return;
      }

      const boostBtn = e.target.closest('[data-post-boost]');
      if (boostBtn) {
        const pid = boostBtn.getAttribute('data-post-boost');
        const post = (state.feedPosts || []).find((p) => p.id === pid);
        if (post && !post.boosted) {
          if (Number(state.credits || 0) < 2) {
            showToast('Not enough Free Credits (need 2 credits to boost).');
            return;
          }
          state.credits -= 2;
          post.boosted = true;
          Storage.saveCredits(state.credits);
          Storage.saveFeedPosts(state.feedPosts);
          renderFeed();
          showToast('Post boosted to Featured! (2 Free Credits used)');
        }
        return;
      }

      const delPostBtn = e.target.closest('[data-post-delete]');
      if (delPostBtn) {
        const pid = delPostBtn.getAttribute('data-post-delete');
        state.feedPosts = (state.feedPosts || []).filter((p) => p.id !== pid);
        Storage.saveFeedPosts(state.feedPosts);
        renderFeed();
        showToast('Post deleted.');
        return;
      }

      // Card actions
      const actionBtn = e.target.closest('[data-action]');
      if (actionBtn) {
        const action = actionBtn.getAttribute('data-action');
        const id = actionBtn.getAttribute('data-id');
        if (action === 'bookmark') toggleBookmark(id);
        if (action === 'details') openDetailsModal(id);
        if (action === 'apply') openApplyModal(id);
        if (action === 'goto-tracker') setActiveView('tracker');
        return;
      }

      // Details modal actions
      const modalBookmark = e.target.closest('[data-modal-bookmark]');
      if (modalBookmark) {
        const id = modalBookmark.getAttribute('data-modal-bookmark');
        toggleBookmark(id);
        openDetailsModal(id);
        return;
      }

      const modalApply = e.target.closest('[data-modal-apply]');
      if (modalApply) {
        const id = modalApply.getAttribute('data-modal-apply');
        closeModal('modal-details');
        openApplyModal(id);
        return;
      }

      if (e.target.closest('[data-modal-goto-tracker]')) {
        closeModal('modal-details');
        setActiveView('tracker');
        return;
      }

      const planFromDetails = e.target.closest('[data-plan-skill]');
      if (planFromDetails) {
        addLearningSkill(planFromDetails.getAttribute('data-plan-skill'));
        planFromDetails.disabled = true;
        planFromDetails.textContent = '✓ In Learning Plan';
        return;
      }

      // Tracker status pills
      const statusTab = e.target.closest('[data-tracker-status]');
      if (statusTab) {
        trackerFilters.status = statusTab.getAttribute('data-tracker-status');
        renderTracker();
        return;
      }

      // Tracker advance/pitch/delete
      const advBtn = e.target.closest('[data-app-advance]');
      if (advBtn) {
        const appId = advBtn.getAttribute('data-app-advance');
        const app = state.applications.find((a) => a.id === appId);
        if (app) {
          const idx = ADVANCE_SEQUENCE.indexOf(app.status);
          if (idx !== -1 && idx < ADVANCE_SEQUENCE.length - 1) {
            app.status = ADVANCE_SEQUENCE[idx + 1];
            Storage.saveApplications(state.applications);
            renderHeaderAndHero();
            renderTracker();
            showToast(`Updated ${app.company} to ${app.status}.`);
          }
        }
        return;
      }

      const pitchBtn = e.target.closest('[data-app-toggle-pitch]');
      if (pitchBtn) {
        const appId = pitchBtn.getAttribute('data-app-toggle-pitch');
        if (trackerFilters.expandedPitches.has(appId)) {
          trackerFilters.expandedPitches.delete(appId);
        } else {
          trackerFilters.expandedPitches.add(appId);
        }
        renderTracker();
        return;
      }

      const delAppBtn = e.target.closest('[data-app-delete]');
      if (delAppBtn) {
        const appId = delAppBtn.getAttribute('data-app-delete');
        state.applications = state.applications.filter((a) => a.id !== appId);
        Storage.saveApplications(state.applications);
        renderHeaderAndHero();
        renderTracker();
        showToast('Removed application from tracker.');
        return;
      }

      // Insights actions
      const learnAddBtn = e.target.closest('[data-learn-add]');
      if (learnAddBtn) {
        addLearningSkill(learnAddBtn.getAttribute('data-learn-add'));
        return;
      }

      const profAddBtn = e.target.closest('[data-profile-add-skill]');
      if (profAddBtn) {
        addProfileSkill(profAddBtn.getAttribute('data-profile-add-skill'));
        return;
      }

      const planCompleteAdd = e.target.closest('[data-plan-complete-add]');
      if (planCompleteAdd) {
        const idx = Number(planCompleteAdd.getAttribute('data-plan-complete-add'));
        const entry = state.learningPlan[idx];
        if (entry) {
          entry.completed = true;
          Storage.saveLearningPlan(state.learningPlan);
          addProfileSkill(entry.skill, true);
          renderInsights();
          showToast(`Marked "${entry.skill}" learned and added to Campus Profile!`);
        }
        return;
      }

      const planRemove = e.target.closest('[data-plan-remove]');
      if (planRemove) {
        const idx = Number(planRemove.getAttribute('data-plan-remove'));
        state.learningPlan.splice(idx, 1);
        Storage.saveLearningPlan(state.learningPlan);
        renderInsights();
        return;
      }

      // Profile skill & track chips
      const remSkillBtn = e.target.closest('[data-remove-skill]');
      if (remSkillBtn) {
        removeProfileSkill(remSkillBtn.getAttribute('data-remove-skill'));
        return;
      }

      const quickSkillBtn = e.target.closest('[data-toggle-quick-skill]');
      if (quickSkillBtn) {
        const s = quickSkillBtn.getAttribute('data-toggle-quick-skill');
        const exists = (state.profile.skills || []).some((x) => x.toLowerCase() === s.toLowerCase());
        if (exists) removeProfileSkill(s);
        else addProfileSkill(s);
        return;
      }

      const trackToggleBtn = e.target.closest('[data-toggle-track]');
      if (trackToggleBtn) {
        const t = trackToggleBtn.getAttribute('data-toggle-track');
        const list = state.profile.preferredTracks || [];
        const idx = list.indexOf(t);
        if (idx === -1) list.push(t);
        else list.splice(idx, 1);
        Storage.saveProfile(state.profile);
        renderHeaderAndHero();
        renderProfile();
        showToast('Updated preferred tracks.');
      }
    });

    // Change events (selects, checkboxes, tracker inline edits)
    document.addEventListener('change', (e) => {
      const t = e.target;
      if (t.id === 'filter-mode') { filters.mode = t.value; renderDiscover(); }
      else if (t.id === 'filter-min-match') { filters.minMatch = Number(t.value) || 0; renderDiscover(); }
      else if (t.id === 'filter-stipend') { filters.minStipend = Number(t.value) || 0; renderDiscover(); }
      else if (t.id === 'sort-by') { filters.sortBy = t.value; renderDiscover(); }
      else if (t.id === 'filter-ppo') { filters.ppoOnly = t.checked; renderDiscover(); }
      else if (t.id === 'filter-bookmarked') { filters.bookmarkedOnly = t.checked; renderDiscover(); }
      else if (t.id === 'events-filter-mode') { eventFilters.mode = t.value; renderEvents(); }
      else if (t.id === 'events-sort-by') { eventFilters.sortBy = t.value; renderEvents(); }
      else if (t.id === 'events-filter-ppi') { eventFilters.ppiOnly = t.checked; renderEvents(); }
      else if (t.id === 'events-filter-saved') { eventFilters.savedOnly = t.checked; renderEvents(); }

      else if (t.hasAttribute('data-app-status')) {
        const appId = t.getAttribute('data-app-status');
        const app = state.applications.find((a) => a.id === appId);
        if (app) {
          app.status = t.value;
          Storage.saveApplications(state.applications);
          renderHeaderAndHero();
          renderTracker();
          showToast(`${app.company} status updated to ${app.status}.`);
        }
      } else if (t.hasAttribute('data-app-notes')) {
        const appId = t.getAttribute('data-app-notes');
        const app = state.applications.find((a) => a.id === appId);
        if (app) {
          app.notes = t.value;
          Storage.saveApplications(state.applications);
          showToast('Saved application note.');
        }
      } else if (t.hasAttribute('data-app-date')) {
        const appId = t.getAttribute('data-app-date');
        const app = state.applications.find((a) => a.id === appId);
        if (app) {
          app.interviewDate = t.value;
          Storage.saveApplications(state.applications);
          showToast('Saved interview date.');
        }
      } else if (t.hasAttribute('data-plan-toggle')) {
        const idx = Number(t.getAttribute('data-plan-toggle'));
        if (state.learningPlan[idx]) {
          state.learningPlan[idx].completed = t.checked;
          Storage.saveLearningPlan(state.learningPlan);
          renderInsights();
        }
      } else if (t.hasAttribute('data-readiness-id')) {
        const rId = t.getAttribute('data-readiness-id');
        const item = state.readiness.find((r) => r.id === rId);
        if (item) {
          item.done = t.checked;
          Storage.saveReadiness(state.readiness);
          renderInsights();
        }
      }
    });

    // Search inputs
    const searchInput = document.getElementById('search-input');
    const clearSearchBtn = document.getElementById('clear-search-btn');
    searchInput.addEventListener('input', () => {
      filters.search = searchInput.value;
      clearSearchBtn.classList.toggle('hidden', !filters.search);
      renderDiscover();
    });
    clearSearchBtn.addEventListener('click', () => {
      filters.search = '';
      searchInput.value = '';
      clearSearchBtn.classList.add('hidden');
      renderDiscover();
    });

    document.getElementById('tracker-search').addEventListener('input', (e) => {
      trackerFilters.search = e.target.value;
      renderTracker();
    });

    // Events search, mobile filters toggle & clear buttons
    const eventsSearchInput = document.getElementById('events-search-input');
    const eventsClearSearchBtn = document.getElementById('events-clear-search-btn');
    eventsSearchInput.addEventListener('input', () => {
      eventFilters.search = eventsSearchInput.value;
      eventsClearSearchBtn.classList.toggle('hidden', !eventFilters.search);
      renderEvents();
    });
    eventsClearSearchBtn.addEventListener('click', () => {
      eventFilters.search = '';
      eventsSearchInput.value = '';
      eventsClearSearchBtn.classList.add('hidden');
      renderEvents();
    });

    const eventsToggleFiltersBtn = document.getElementById('events-toggle-filters-btn');
    const eventsFilterBar = document.getElementById('events-filter-bar');
    eventsToggleFiltersBtn.addEventListener('click', () => {
      const isOpen = eventsFilterBar.classList.toggle('open');
      eventsToggleFiltersBtn.setAttribute('aria-expanded', String(isOpen));
    });

    document.getElementById('events-clear-filters-btn').addEventListener('click', resetEventFilters);
    document.getElementById('events-empty-reset-btn').addEventListener('click', resetEventFilters);

    // Campus Feed search, reset & post composer
    document.getElementById('feed-search').addEventListener('input', (e) => {
      feedFilters.search = e.target.value;
      renderFeed();
    });

    document.getElementById('feed-clear-creator-btn').addEventListener('click', () => {
      feedFilters.creatorId = null;
      renderFeed();
    });

    document.getElementById('feed-reset-btn').addEventListener('click', () => {
      feedFilters.tab = 'all';
      feedFilters.search = '';
      feedFilters.creatorId = null;
      document.getElementById('feed-search').value = '';
      renderFeed();
    });

    document.getElementById('open-create-post-btn').addEventListener('click', () => {
      document.getElementById('create-post-form').reset();
      openModal('modal-create-post');
    });

    document.getElementById('create-post-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const boostRequested = document.getElementById('post-boost-check').checked;
      if (boostRequested && Number(state.credits || 0) < 2) {
        showToast('You need 2 Free Credits to boost, or uncheck Boost to publish for free.');
        return;
      }

      const fileInput = document.getElementById('post-image-file');
      const file = fileInput && fileInput.files && fileInput.files[0];

      const finishPublish = (imageDataUrl) => {
        const p = state.profile;
        const handleSlug = '@' + (p.name || 'student').toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '');
        const newPost = {
          id: 'post-' + Date.now(),
          authorId: 'me',
          authorName: p.name || 'Campus Student',
          authorHandle: handleSlug,
          authorInitials: getInitials(p.name),
          authorAccent: '#4f46e5',
          authorMeta: `${p.college || 'Campus'} · Class of ${p.gradYear || 2027}`,
          tag: document.getElementById('post-tag').value,
          caption: document.getElementById('post-caption').value.trim(),
          bannerTitle: document.getElementById('post-banner-title').value.trim(),
          bannerSubtitle: (p.skills || []).slice(0, 4).join(' · '),
          bannerGradient: document.getElementById('post-theme').value,
          imageDataUrl: imageDataUrl || '',
          projectUrl: document.getElementById('post-link').value.trim(),
          likes: 0,
          likedByMe: false,
          savedByMe: false,
          boosted: boostRequested,
          createdAt: 'Just now',
          comments: []
        };

        if (boostRequested) {
          state.credits = Math.max(0, Number(state.credits || 0) - 2);
          Storage.saveCredits(state.credits);
        }

        state.feedPosts.unshift(newPost);
        Storage.saveFeedPosts(state.feedPosts);
        feedFilters.tab = 'all';
        feedFilters.creatorId = null;
        closeModal('modal-create-post');
        renderFeed();
        showToast(boostRequested ? 'Published & boosted to Featured!' : 'Post published to Campus Feed!');
      };

      if (file) {
        resizeImageToDataUrl(file, finishPublish);
      } else {
        finishPublish('');
      }
    });

    // Delegated comment form submissions
    document.addEventListener('submit', (e) => {
      const cForm = e.target.closest('[data-comment-form]');
      if (!cForm) return;
      e.preventDefault();
      const pid = cForm.getAttribute('data-comment-form');
      const input = cForm.querySelector('input');
      const text = input ? input.value.trim() : '';
      if (!text) return;
      const post = (state.feedPosts || []).find((p) => p.id === pid);
      if (post) {
        if (!Array.isArray(post.comments)) post.comments = [];
        post.comments.push({
          id: 'c-' + Date.now(),
          author: state.profile.name || 'Campus Student',
          text,
          time: 'Just now'
        });
        feedFilters.openComments.add(pid);
        Storage.saveFeedPosts(state.feedPosts);
        renderFeed();
        showToast('Comment added.');
      }
    });

    // Mobile filter drawer toggle
    const toggleFiltersBtn = document.getElementById('toggle-filters-btn');
    const filterBar = document.getElementById('filter-bar');
    toggleFiltersBtn.addEventListener('click', () => {
      const isOpen = filterBar.classList.toggle('open');
      toggleFiltersBtn.setAttribute('aria-expanded', String(isOpen));
    });

    // Clear filters buttons
    document.getElementById('clear-filters-btn').addEventListener('click', resetDiscoverFilters);
    document.getElementById('empty-reset-filters').addEventListener('click', resetDiscoverFilters);

    // Hero KPI shortcuts
    document.getElementById('kpi-top-matches-btn').addEventListener('click', () => {
      resetDiscoverFilters();
      filters.minMatch = 75;
      document.getElementById('filter-min-match').value = '75';
      setActiveView('discover');
    });

    document.getElementById('kpi-bookmarks-btn').addEventListener('click', () => {
      resetDiscoverFilters();
      filters.bookmarkedOnly = true;
      document.getElementById('filter-bookmarked').checked = true;
      setActiveView('discover');
    });

    // Theme & Reset Demo
    document.getElementById('theme-toggle').addEventListener('click', () => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      Storage.saveTheme(state.theme);
      applyTheme(state.theme);
    });

    document.getElementById('reset-demo-btn').addEventListener('click', () => {
      if (window.confirm('Restore the default Campus Profile, bookmarks, and sample applications?')) {
        state = Storage.resetAll();
        applyTheme(state.theme);
        resetDiscoverFilters();
        resetEventFilters();
        feedFilters.tab = 'all';
        feedFilters.search = '';
        feedFilters.creatorId = null;
        renderHeaderAndHero();
        setActiveView(state.activeView);
        showToast('Demo data restored.');
      }
    });

    // Learning plan add form
    document.getElementById('learning-add-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('learning-skill-input');
      if (input.value.trim()) {
        addLearningSkill(input.value);
        input.value = '';
      }
    });

    // Profile skill input & form submit
    const skillAddInput = document.getElementById('skill-add-input');
    document.getElementById('skill-add-btn').addEventListener('click', () => {
      if (addProfileSkill(skillAddInput.value)) {
        skillAddInput.value = '';
      }
    });
    skillAddInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (addProfileSkill(skillAddInput.value)) {
          skillAddInput.value = '';
        }
      }
    });

    document.getElementById('profile-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const cgpaRaw = Number(document.getElementById('prof-cgpa').value);
      const cgpa = Math.max(0, Math.min(10, Number.isFinite(cgpaRaw) ? cgpaRaw : 0));

      state.profile = {
        ...state.profile,
        name: document.getElementById('prof-name').value.trim() || 'Campus Student',
        college: document.getElementById('prof-college').value.trim(),
        degree: document.getElementById('prof-degree').value.trim(),
        gradYear: Number(document.getElementById('prof-grad-year').value) || 2027,
        cgpa,
        city: document.getElementById('prof-city').value.trim(),
        preferredMode: document.getElementById('prof-mode').value,
        minStipend: Math.max(0, Number(document.getElementById('prof-stipend').value) || 0),
        availability: document.getElementById('prof-availability').value.trim(),
        portfolioUrl: document.getElementById('prof-portfolio').value.trim(),
        highlight: document.getElementById('prof-highlight').value.trim()
      };

      Storage.saveProfile(state.profile);
      renderHeaderAndHero();
      renderProfile();
      const status = document.getElementById('profile-save-status');
      status.textContent = 'Saved! Match scores updated.';
      setTimeout(() => { status.textContent = ''; }, 3000);
      showToast('Campus Profile saved & matches recalculated.');
    });

    // Apply form & pitch actions
    document.getElementById('regenerate-pitch-btn').addEventListener('click', () => {
      if (!activeApplyInternshipId) return;
      const item = Data.INTERNSHIPS.find((i) => i.id === activeApplyInternshipId);
      if (!item) return;
      const match = Engine.computeMatch(state.profile, item);
      document.getElementById('apply-pitch').value = Engine.generateTailoredPitch(state.profile, item, match);
      showToast('Regenerated pitch from your Campus Profile.');
    });

    document.getElementById('copy-pitch-btn').addEventListener('click', () => {
      const txt = document.getElementById('apply-pitch').value;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(() => showToast('Pitch copied to clipboard.'));
      } else {
        showToast('Select and copy the pitch text.');
      }
    });

    document.getElementById('apply-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const item = Data.INTERNSHIPS.find((i) => i.id === activeApplyInternshipId);
      if (!item) return;

      const today = new Date().toISOString().slice(0, 10);
      const newApp = {
        id: 'app-' + Date.now(),
        internshipId: item.id,
        company: item.company,
        role: item.title,
        location: item.location,
        mode: item.mode,
        stipend: item.stipend,
        status: 'Applied',
        appliedDate: today,
        interviewDate: '',
        notes: document.getElementById('apply-notes').value.trim(),
        pitch: document.getElementById('apply-pitch').value.trim(),
        portfolioUrl: document.getElementById('apply-portfolio').value.trim(),
        isExternal: false
      };

      state.applications.unshift(newApp);
      Storage.saveApplications(state.applications);
      closeModal('modal-apply');
      renderHeaderAndHero();
      if (state.activeView === 'discover') renderDiscover();
      if (state.activeView === 'tracker') renderTracker();
      showToast(`Applied to ${item.company} — added to Application Tracker!`);
    });

    // Custom external application modal
    document.getElementById('open-custom-app-btn').addEventListener('click', () => {
      document.getElementById('custom-app-form').reset();
      openModal('modal-custom-app');
    });

    document.getElementById('custom-app-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const company = document.getElementById('custom-company').value.trim();
      const role = document.getElementById('custom-role').value.trim();
      if (!company || !role) return;

      const newApp = {
        id: 'app-' + Date.now(),
        internshipId: null,
        company,
        role,
        location: document.getElementById('custom-location').value.trim() || 'India',
        mode: document.getElementById('custom-mode').value,
        stipend: Math.max(0, Number(document.getElementById('custom-stipend').value) || 0),
        status: document.getElementById('custom-status').value,
        appliedDate: new Date().toISOString().slice(0, 10),
        interviewDate: '',
        notes: document.getElementById('custom-notes').value.trim(),
        pitch: '',
        portfolioUrl: state.profile.portfolioUrl || '',
        isExternal: true
      };

      state.applications.unshift(newApp);
      Storage.saveApplications(state.applications);
      closeModal('modal-custom-app');
      renderHeaderAndHero();
      renderTracker();
      showToast(`Logged external application at ${company}.`);
    });

    document.getElementById('export-csv-btn').addEventListener('click', exportTrackerCsv);

    // Escape closes any open modal
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.add('hidden'));
      }
    });
  }

  // --------------------------------------------------------------------------
  // Init
  // --------------------------------------------------------------------------

  function init() {
    applyTheme(state.theme);
    populateSkillDatalist();
    bindEvents();
    renderHeaderAndHero();
    setActiveView(state.activeView);
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
