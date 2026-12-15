window.__ModuleLoader__.load({
  id: 'dsh-session-focus',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const PANEL_ID = 'session-focus';
    const NS = 'sessionFocus';

    // Sessions finish silently otherwise: keep recently answered ones visible
    // so the user can find their way back. Window and cap are constants here;
    // promoting them to a Config row needs host→client plumbing (a follow-up).
    const RECENT_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;
    const DAY_MS = 24 * 60 * 60 * 1000;
    const HOUR_MS = 60 * 60 * 1000;
    const MINUTE_MS = 60 * 1000;

    /** Coarse "how long ago" label: days, then hours, then minutes, then "<1 minute". */
    function agoLabel(elapsed, t) {
      if (elapsed >= DAY_MS) return agoT(t, 'time.ago.days', Math.floor(elapsed / DAY_MS));
      if (elapsed >= HOUR_MS) return agoT(t, 'time.ago.hours', Math.floor(elapsed / HOUR_MS));
      if (elapsed >= MINUTE_MS) return agoT(t, 'time.ago.minutes', Math.floor(elapsed / MINUTE_MS));
      return t('time.ago.lessThanMinute');
    }

    /** The locale `t` reads plain keys only: pick the plural key in JS. */
    function agoT(t, base, n) {
      return t(n === 1 ? `${base}.one` : `${base}.other`, { n });
    }

    // Quick-entry visibility preference: browser-local, default on, reactive
    // so the sidebar button and the settings switch stay in sync.
    const PREF_KEY = 'dsh-session-focus.showQuickEntry';
    const prefListeners = new Set();
    let prefCache = true;
    try {
      const raw = localStorage.getItem(PREF_KEY);
      if (raw !== null) prefCache = raw !== 'false';
    } catch { /* private mode: keep the default */ }
    function getPref() {
      return prefCache;
    }
    function setPref(next) {
      prefCache = next;
      try { localStorage.setItem(PREF_KEY, String(next)); } catch { /* keep memory state */ }
      for (const listener of prefListeners) listener();
    }
    function subscribePref(listener) {
      prefListeners.add(listener);
      return () => prefListeners.delete(listener);
    }

    // ------------------------------------------------------------------
    // Dictionaries (the key-set source of truth is the Simplified Chinese set)
    // ------------------------------------------------------------------
    const zh = {
      'panel.label': '会话聚焦',
      'section.pinned': '置顶',
      'section.attention': '需要关注',
      'section.recent': '最近完成',
      'chip.running': '正在回答',
      'chip.pending': '等待交互',
      'chip.unread': '未读',
      'chip.done': '已完成',
      'action.markRead': '标记已读',
      'settings.quickEntry': '显示会话聚焦快捷入口',
      'settings.quickEntryDesc': '在“新建会话”按钮右侧常驻显示会话聚焦快捷按钮；关闭后仅保留侧边栏列表入口。',
      'time.ago.lessThanMinute': '不足 1 分钟',
      'time.ago.days.one': '{n} 天前',
      'time.ago.days.other': '{n} 天前',
      'time.ago.hours.one': '{n} 小时前',
      'time.ago.hours.other': '{n} 小时前',
      'time.ago.minutes.one': '{n} 分钟前',
      'time.ago.minutes.other': '{n} 分钟前',
      'empty.pinned': '没有置顶的会话',
      'empty.attention': '没有需要关注的会话',
      'state.loading': '正在加载…',
      'state.error': '工作区数据加载失败',
    };
    const en = {
      'panel.label': 'Session focus',
      'section.pinned': 'Pinned',
      'section.attention': 'Needs attention',
      'section.recent': 'Recently completed',
      'chip.running': 'Answering',
      'chip.pending': 'Waiting',
      'chip.unread': 'Unread',
      'chip.done': 'Done',
      'action.markRead': 'Mark as read',
      'settings.quickEntry': 'Show the session focus quick entry',
      'settings.quickEntryDesc': 'Keeps a persistent focus button beside New Session; when off, only the list entry remains.',
      'time.ago.lessThanMinute': 'less than 1 minute ago',
      'time.ago.days.one': '{n} day ago',
      'time.ago.days.other': '{n} days ago',
      'time.ago.hours.one': '{n} hour ago',
      'time.ago.hours.other': '{n} hours ago',
      'time.ago.minutes.one': '{n} minute ago',
      'time.ago.minutes.other': '{n} minutes ago',
      'empty.pinned': 'No pinned sessions',
      'empty.attention': 'Nothing needs attention',
      'state.loading': 'Loading…',
      'state.error': 'Workspace data failed to load',
    };
    const ja = {
      'panel.label': '注目セッション',
      'section.pinned': 'ピン留め',
      'section.attention': '要対応',
      'section.recent': '最近完了',
      'chip.running': '応答中',
      'chip.pending': '待機中',
      'chip.unread': '未読',
      'chip.done': '完了',
      'action.markRead': '既読にする',
      'settings.quickEntry': 'セッション聚焦ショートカットを表示',
      'settings.quickEntryDesc': '「新規セッション」の右に恒久的なショートカットボタンを常に表示します。オフにするとリスト入口のみ残ります。',
      'time.ago.lessThanMinute': '1 分以内',
      'time.ago.days.one': '{n} 日前',
      'time.ago.days.other': '{n} 日前',
      'time.ago.hours.one': '{n} 時間前',
      'time.ago.hours.other': '{n} 時間前',
      'time.ago.minutes.one': '{n} 分前',
      'time.ago.minutes.other': '{n} 分前',
      'empty.pinned': 'ピン留めのセッションはありません',
      'empty.attention': '要対応のセッションはありません',
      'state.loading': '読み込み中…',
      'state.error': 'ワークスペースデータを読み込めませんでした',
    };
    const es = {
      'panel.label': 'Sesiones destacadas',
      'section.pinned': 'Fijadas',
      'section.attention': 'Requieren atención',
      'section.recent': 'Completadas recientemente',
      'chip.running': 'Respondiendo',
      'chip.pending': 'En espera',
      'chip.unread': 'No leídas',
      'chip.done': 'Completada',
      'action.markRead': 'Marcar como leída',
      'settings.quickEntry': 'Mostrar el acceso rápido de sesiones destacadas',
      'settings.quickEntryDesc': 'Mantiene un botón de acceso persistente junto a Nueva sesión; al desactivarlo, solo queda la entrada de la lista.',
      'time.ago.lessThanMinute': 'hace menos de 1 minuto',
      'time.ago.days.one': 'hace {n} día',
      'time.ago.days.other': 'hace {n} días',
      'time.ago.hours.one': 'hace {n} hora',
      'time.ago.hours.other': 'hace {n} horas',
      'time.ago.minutes.one': 'hace {n} minuto',
      'time.ago.minutes.other': 'hace {n} minutos',
      'empty.pinned': 'No hay sesiones fijadas',
      'empty.attention': 'Ninguna sesión requiere atención',
      'state.loading': 'Cargando…',
      'state.error': 'No se pudieron cargar los datos del espacio de trabajo',
    };
    const fr = {
      'panel.label': 'Sessions suivies',
      'section.pinned': 'Épinglées',
      'section.attention': 'Nécessitent une attention',
      'section.recent': 'Récemment terminées',
      'chip.running': 'En cours de réponse',
      'chip.pending': 'En attente',
      'chip.unread': 'Non lues',
      'chip.done': 'Terminée',
      'action.markRead': 'Marquer comme lue',
      'settings.quickEntry': 'Afficher l\'accès rapide aux sessions suivies',
      'settings.quickEntryDesc': 'Garde un bouton d\'accès persistent à côté de Nouvelle session ; désactivé, seule l\'entrée de la liste subsiste.',
      'time.ago.lessThanMinute': 'il y a moins d\'1 minute',
      'time.ago.days.one': 'il y a {n} jour',
      'time.ago.days.other': 'il y a {n} jours',
      'time.ago.hours.one': 'il y a {n} heure',
      'time.ago.hours.other': 'il y a {n} heures',
      'time.ago.minutes.one': 'il y a {n} minute',
      'time.ago.minutes.other': 'il y a {n} minutes',
      'empty.pinned': 'Aucune session épinglée',
      'empty.attention': 'Aucune session ne nécessite une attention',
      'state.loading': 'Chargement…',
      'state.error': 'Échec du chargement des données de l\'espace de travail',
    };
    const de = {
      'panel.label': 'Beobachtete Sitzungen',
      'section.pinned': 'Angeheftet',
      'section.attention': 'Braucht Aufmerksamkeit',
      'section.recent': 'Kürzlich abgeschlossen',
      'chip.running': 'antwortet',
      'chip.pending': 'Wartet',
      'chip.unread': 'Ungelesen',
      'chip.done': 'Abgeschlossen',
      'action.markRead': 'Als gelesen markieren',
      'settings.quickEntry': 'Schnellzugriff für beobachtete Sitzungen anzeigen',
      'settings.quickEntryDesc': 'Platziert eine dauerhafte Schaltfläche neben „Neue Unterhaltung“; bei Aus bleibt nur der Listeneintrag.',
      'time.ago.lessThanMinute': 'vor weniger als 1 Minute',
      'time.ago.days.one': 'vor {n} Tag',
      'time.ago.days.other': 'vor {n} Tagen',
      'time.ago.hours.one': 'vor {n} Stunde',
      'time.ago.hours.other': 'vor {n} Stunden',
      'time.ago.minutes.one': 'vor {n} Minute',
      'time.ago.minutes.other': 'vor {n} Minuten',
      'empty.pinned': 'Keine angehefteten Sitzungen',
      'empty.attention': 'Keine Sitzung braucht Aufmerksamkeit',
      'state.loading': 'Wird geladen…',
      'state.error': 'Die Arbeitsbereichsdaten konnten nicht geladen werden',
    };
    const ru = {
      'panel.label': 'Отслеживаемые сессии',
      'section.pinned': 'Закреплённые',
      'section.attention': 'Требуют внимания',
      'section.recent': 'Недавно завершённые',
      'chip.running': 'Отвечает',
      'chip.pending': 'Ожидание',
      'chip.unread': 'Не прочитано',
      'chip.done': 'Завершено',
      'action.markRead': 'Отметить прочитанным',
      'settings.quickEntry': 'Показывать быстрый вход отслеживаемых сессий',
      'settings.quickEntryDesc': 'Постоянная кнопка рядом с «Новый диалог»; при отключении остаётся только запись в списке.',
      'time.ago.lessThanMinute': 'меньше минуты назад',
      'time.ago.days.one': '{n} дн. назад',
      'time.ago.days.other': '{n} дн. назад',
      'time.ago.hours.one': '{n} ч. назад',
      'time.ago.hours.other': '{n} ч. назад',
      'time.ago.minutes.one': '{n} мин назад',
      'time.ago.minutes.other': '{n} мин назад',
      'empty.pinned': 'Нет закреплённых сессий',
      'empty.attention': 'Нет сессий, требующих внимания',
      'state.loading': 'Загрузка…',
      'state.error': 'Не удалось загрузить данные рабочего пространства',
    };
    const pt = {
      'panel.label': 'Sessões em foco',
      'section.pinned': 'Fixadas',
      'section.attention': 'Precisam de atenção',
      'section.recent': 'Concluídas recentemente',
      'chip.running': 'Respondendo',
      'chip.pending': 'Aguardando',
      'chip.unread': 'Não lidas',
      'chip.done': 'Concluída',
      'action.markRead': 'Marcar como lida',
      'settings.quickEntry': 'Mostrar o acesso rápido das sessões em foco',
      'settings.quickEntryDesc': 'Mantém um botão persistente ao lado de Nova conversa; quando desativado, resta apenas a entrada da lista.',
      'time.ago.lessThanMinute': 'há menos de 1 minuto',
      'time.ago.days.one': 'há {n} dia',
      'time.ago.days.other': 'há {n} dias',
      'time.ago.hours.one': 'há {n} hora',
      'time.ago.hours.other': 'há {n} horas',
      'time.ago.minutes.one': 'há {n} minuto',
      'time.ago.minutes.other': 'há {n} minutos',
      'empty.pinned': 'Nenhuma sessão fixada',
      'empty.attention': 'Nenhuma sessão precisa de atenção',
      'state.loading': 'Carregando…',
      'state.error': 'Falha ao carregar os dados do espaço de trabalho',
    };

    // ------------------------------------------------------------------
    // Pure selection over the shared status/workspace snapshots
    // ------------------------------------------------------------------
    /** A listed Session the panel may show: not blank, not archived. */
    function eligible(id, byId, archived) {
      const row = byId[id];
      return row !== undefined && row.blank !== true && !archived.has(id);
    }

    /**
     * Subagent Sessions run delegated tasks under a parent conversation;
     * their completions are not the user's own unread work, so they never
     * enter the attention section (the built-in sidebar hides them too).
     */
    function isSubagent(row) {
      return row !== undefined && row.origin === 'subagent';
    }

    /** Per-Session flags from the shared status table, with the row fallback for running. */
    function flagsFor(id, row, status) {
      const current = status.get(id);
      const running = row.running === true || (current !== undefined && current.running === true);
      const pending = current !== undefined && current.pendingInteraction !== undefined;
      const unread = current !== undefined && current.completionUnread === true;
      const failed = current !== undefined && current.completionFailed === true;
      return { running, pending, unread, failed, needsAttention: running || pending || unread };
    }

    /**
     * Split the snapshots into the panel's two sections. Pinned keeps the
     * Host pin order and carries the same status flags; attention excludes
     * pinned ids and sorts by the latest durable update, newest first.
     * `counts` feeds the sidebar pills: running / attention (pending or
     * unread, not running) / done over every eligible listed Session.
     */
    function computeFocus(workspaces, sessions, status) {
      const byId = sessions.byId || {};
      const archived = new Set(workspaces.archivedSessionIds || []);
      // sessionId -> owning Workspace path, the fallback directory for a row.
      const workspacePaths = new Map();
      for (const ws of workspaces.items || []) {
        for (const sid of ws.sessionIds || []) workspacePaths.set(sid, ws.path);
      }
      const dirOf = (id, row) => row.cwd || workspacePaths.get(id) || '';
      const pinned = [];
      for (const id of workspaces.pinnedSessionIds || []) {
        if (!eligible(id, byId, archived)) continue;
        const row = byId[id];
        pinned.push(Object.assign({ id, row, dir: dirOf(id, row) }, flagsFor(id, row, status)));
      }
      const pinnedSet = new Set(pinned.map(item => item.id));
      const attention = [];
      const recent = [];
      let running = 0;
      let attentionCount = 0;
      let done = 0;
      const now = Date.now();
      for (const id of sessions.ids || []) {
        const row = byId[id];
        if (!eligible(id, byId, archived) || isSubagent(row)) continue;
        const flags = flagsFor(id, row, status);
        if (flags.running) running++;
        else if (flags.pending || flags.unread) attentionCount++;
        else {
          done++;
          if (!pinnedSet.has(id) && now - (row.updatedAt || 0) <= RECENT_WINDOW_MS) {
            recent.push(Object.assign({ id, row, dir: dirOf(id, row) }, flags));
          }
        }
        if (pinnedSet.has(id) || !(flags.running || flags.pending || flags.unread)) continue;
        attention.push(Object.assign({ id, row, dir: dirOf(id, row) }, flags));
      }
      attention.sort((a, b) => (b.row.updatedAt || 0) - (a.row.updatedAt || 0));
      recent.sort((a, b) => (b.row.updatedAt || 0) - (a.row.updatedAt || 0));
      return { pinned, attention, recent, counts: { running, attention: attentionCount, done } };
    }

    const CSS = [
      '.dsf-panel{display:flex;flex-direction:column;height:100%;overflow-y:auto;box-sizing:border-box;padding:16px 10px 32px;color:var(--dsw-alias-label-primary);}',
      '.dsf-header{font-size:15px;font-weight:600;padding:0 8px 12px;}',
      '.dsf-section{margin-bottom:18px;}',
      '.dsf-section-title{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary);padding:4px 8px;}',
      '.dsf-section-count{font-weight:400;}',
      '.dsf-row{display:flex;align-items:center;gap:8px;width:100%;padding:7px 8px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;text-align:left;}',
      '.dsf-row:hover{background:var(--dsw-alias-bg-layer-2);box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l1);}',
      '.dsf-row:hover .dsf-path{color:var(--dsw-alias-label-primary);}',
      '.dsf-row-main{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:8px;background:transparent;border:0;padding:0;color:inherit;font:inherit;text-align:left;cursor:pointer;}',
      '.dsf-row-main:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px;border-radius:6px;}',
      'button.dsf-state{cursor:pointer;}',
      '.dsf-state:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px;}',
      '.dsf-row:hover .dsf-state-running{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 20%,transparent);}',
      '.dsf-row:hover .dsf-state-pending{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 20%,transparent);}',
      '.dsf-row:hover .dsf-state-unread{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 20%,transparent);}',
      '.dsf-row:hover .dsf-state-failed{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 20%,transparent);}',
      '.dsf-row:hover .dsf-state-done{background:color-mix(in srgb,var(--dsw-alias-label-secondary) 20%,transparent);}',
      '.dsf-row:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px;}',
      '.dsf-ico{flex:0 0 18px;display:flex;align-items:center;justify-content:center;}',
      '.dsf-ico svg{width:14px;height:14px;display:block;}',
      '.dsf-ico-running{color:var(--dsw-alias-state-success-primary);}',
      '.dsf-ico-running svg{animation:dsf-pulse 2s ease-in-out infinite;}',
      '.dsf-ico-pending{color:var(--dsw-alias-state-warn-primary);}',
      '.dsf-ico-unread{color:var(--dsw-alias-brand-primary);}',
      '.dsf-ico-failed{color:var(--dsw-alias-state-error-primary);}',
      '.dsf-ico-done{color:var(--dsw-alias-label-secondary);}',
      '@keyframes dsf-pulse{0%,100%{opacity:1;transform:scale(1);}50%{opacity:.55;transform:scale(1.12);}}',
      '@media (prefers-reduced-motion: reduce){.dsf-ico-running svg{animation:none;}}',
      '.dsf-state{display:flex;align-items:center;gap:4px;flex:0 0 auto;padding:2px 7px;border-radius:999px;border:1px solid transparent;font-size:11px;line-height:1.4;white-space:nowrap;}',
      '.dsf-state svg{width:10px;height:10px;display:block;flex:none;}',
      '.dsf-state-running{color:var(--dsw-alias-state-success-primary);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 12%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,transparent);}',
      '.dsf-state-running svg{animation:dsf-pulse 2s ease-in-out infinite;}',
      '.dsf-state-pending{color:var(--dsw-alias-state-warn-primary);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 40%,transparent);}',
      '.dsf-state-unread{color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent);}',
      '.dsf-state-failed{color:var(--dsw-alias-state-error-primary);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 12%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 40%,transparent);}',
      '.dsf-state-done{color:var(--dsw-alias-label-secondary);background:color-mix(in srgb,var(--dsw-alias-label-secondary) 12%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-label-secondary) 30%,transparent);}',
      '@media (prefers-reduced-motion: reduce){.dsf-state-running svg{animation:none;}}',
      '.dsf-title{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.dsf-ago{flex:none;font-size:11px;color:var(--dsw-alias-label-secondary);}',
      '.dsf-path{flex:0 1 auto;min-width:0;max-width:40%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:var(--dsw-alias-label-secondary);font-size:11px;}',
      '.dsf-pills{display:flex;align-items:center;gap:4px;}',
      '.dsf-quick{position:relative;display:flex;align-items:center;justify-content:center;flex:none;width:28px;height:28px;border:0;border-radius:8px;background:transparent;color:inherit;cursor:pointer;}',
      '.dsf-quick:hover{background:var(--dsw-alias-bg-layer-2);}',
      '.dsf-quick:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px;}',
      '.dsf-quick::after{content:attr(data-tip);position:absolute;top:calc(100% + 6px);right:0;z-index:40;padding:4px 8px;border-radius:6px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);font-size:11px;line-height:1.4;white-space:nowrap;opacity:0;pointer-events:none;transition:opacity .12s;}',
      '.dsf-quick:hover::after,.dsf-quick:focus-visible::after{opacity:1;}',
      '.dsf-quick-badge{position:absolute;top:-3px;right:-3px;min-width:14px;padding:1px 3px;border-radius:999px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-size:9px;line-height:1.2;text-align:center;}',
      '.dsf-setting-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 4px;}',
      '.dsf-setting-copy{min-width:0;}',
      '.dsf-setting-title{font-size:13px;color:var(--dsw-alias-label-primary);}',
      '.dsf-setting-desc{font-size:11px;color:var(--dsw-alias-label-secondary);margin-top:2px;}',
      '.dsf-switch{flex:none;position:relative;width:34px;height:20px;border:0;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-secondary) 30%,transparent);cursor:pointer;transition:background .12s;}',
      '.dsf-switch-on{background:var(--dsw-alias-brand-primary);}',
      '.dsf-switch-knob{position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:999px;background:var(--dsw-alias-bg-base);transition:transform .12s;}',
      '.dsf-switch-on .dsf-switch-knob{transform:translateX(14px);}',
      '.dsf-switch:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px;}',
      '.dsf-spill{display:flex;align-items:center;gap:3px;padding:2px 6px;border-radius:999px;border:1px solid transparent;font-size:10px;line-height:1.4;}',
      '.dsf-spill svg{width:10px;height:10px;display:block;}',
      '.dsf-spill-running{color:var(--dsw-alias-state-success-primary);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 12%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,transparent);}',
      '.dsf-spill-pending{color:var(--dsw-alias-state-warn-primary);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 40%,transparent);}',
      '.dsf-spill-done{color:var(--dsw-alias-label-secondary);background:color-mix(in srgb,var(--dsw-alias-label-secondary) 12%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-label-secondary) 30%,transparent);}',
      '.dsf-empty{font-size:12px;color:var(--dsw-alias-label-secondary);padding:4px 8px;}',
      '.dsf-tip{position:fixed;z-index:60;max-width:min(420px,calc(100vw - 32px));max-height:35vh;overflow:hidden;padding:8px 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);font-size:12px;line-height:1.5;white-space:normal;overflow-wrap:anywhere;pointer-events:none;}',
      '.dsf-tip-status{font-weight:600;}',
      '.dsf-tip-path{color:var(--dsw-alias-label-secondary);margin-top:2px;}',
    ].join('\n');

    // ------------------------------------------------------------------
    // Plugin
    // ------------------------------------------------------------------
    return {
      inject: ['slots', 'locale', 'uiWorkspace', 'remote', 'remote.sessionStatus', 'layout'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en, ja, es, fr, de, ru, pt }), 'dsh-session-focus: dictionaries');
        // Styles live once at the document level: components mount and unmount
        // (panel closed, no flagged sessions), but the sidebar quick button
        // and its hover tip must keep their styling at all times.
        ctx.effect(() => {
          const style = document.createElement('style');
          style.textContent = CSS;
          document.head.appendChild(style);
          return () => style.remove();
        }, 'dsh-session-focus: styles');

        /** Sidebar row icon: a session list with an attention dot. */
        function FocusIcon(props) {
          const size = props.size || 20;
          return h('svg', {
            viewBox: '0 0 36 36', width: size, height: size,
            'aria-hidden': true, focusable: false,
            style: { display: 'block', pointerEvents: 'none' },
          },
            h('rect', { x: 6, y: 8.2, width: 15, height: 3.4, rx: 1.7, fill: '#77809B' }),
            h('rect', { x: 6, y: 16.3, width: 15, height: 3.4, rx: 1.7, fill: '#77809B' }),
            h('rect', { x: 6, y: 24.4, width: 15, height: 3.4, rx: 1.7, fill: '#77809B' }),
            h('circle', { cx: 27, cy: 18, r: 4.5, fill: '#E0A33E' }),
          );
        }

        /** Semantic status glyphs: shape carries the meaning, color assists. */
        const ICONS = {
          bolt: h('path', { d: 'M13 2 L6.5 13.2 H11.2 L11 22 L17.5 10.8 H12.8 Z', fill: 'currentColor' }),
          hourglass: h('path', { d: 'M6 2 H18 V5 L13.2 12 L18 19 V22 H6 V19 L10.8 12 L6 5 Z', fill: 'currentColor' }),
          envelope: [
            h('rect', { x: 3, y: 5.5, width: 18, height: 13, rx: 2, fill: 'none', stroke: 'currentColor', strokeWidth: 2 }),
            h('path', { d: 'M3.5 7 L12 13 L20.5 7', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }),
          ],
          triangle: [
            h('path', { d: 'M12 3.5 L21 19.5 H3 Z', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinejoin: 'round' }),
            h('path', { d: 'M12 9.5 V14', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' }),
            h('circle', { cx: 12, cy: 16.8, r: 1.2, fill: 'currentColor' }),
          ],
          check: h('path', { d: 'M5 12.5 L10 17.5 L19 7', fill: 'none', stroke: 'currentColor', strokeWidth: 2.5, strokeLinecap: 'round', strokeLinejoin: 'round' }),
        };

        /** State key → glyph shape; colors come from the dsf-ico-<state> classes. */
        const ICON_SHAPE = {
          running: 'bolt',
          pending: 'hourglass',
          unread: 'envelope',
          failed: 'triangle',
          done: 'check',
        };

        /** Priority: answering > waiting > unread (failed first) > done. */
        function statusOf(item, t) {
          if (item.running) return { kind: 'running', label: t('chip.running') };
          if (item.pending) return { kind: 'pending', label: t('chip.pending') };
          if (item.unread) {
            return item.failed
              ? { kind: 'failed', label: t('chip.unread') }
              : { kind: 'unread', label: t('chip.unread') };
          }
          return { kind: 'done', label: t('chip.done') };
        }

        /**
         * Trailing status pills: one icon+number pill per status group. The
         * collapsed rail shows a single glyph. It renders inside the row's
         * button and holds no interactive elements.
         */
        function StatusPills(props) {
          const t = ctx.locale.bind(NS);
          const workspaces = props.useWorkspaces(snapshot => snapshot);
          const sessions = props.useSessions(snapshot => snapshot);
          const status = props.useSessionStatus(snapshot => snapshot);
          const { counts } = computeFocus(workspaces, sessions, status);
          if (!counts.running && !counts.attention) return null;
          if (props.wide === false) {
            const kind = counts.running ? 'running' : 'pending';
            const icon = counts.running ? 'bolt' : 'hourglass';
            return h(React.Fragment, null,
              h('span', { className: 'dsf-ico dsf-ico-' + kind, style: { flex: '0 0 auto' } },
                h('svg', { viewBox: '0 0 24 24', width: 10, height: 10, 'aria-hidden': true }, ICONS[icon])),
            );
          }
          const pill = (kind, icon, num, label) => (num === 0 ? null : h('span', {
            className: 'dsf-spill dsf-spill-' + kind, role: 'img',
            'aria-label': `${label} ${num}`, title: `${label} ${num}`,
          },
            h('svg', { viewBox: '0 0 24 24', width: 10, height: 10, 'aria-hidden': true }, ICONS[icon]),
            h('span', null, String(num)),
          ));
          return h(React.Fragment, null,
            h('span', { className: 'dsf-pills' },
              pill('running', 'bolt', counts.running, t('chip.running')),
              pill('pending', 'hourglass', counts.attention, t('chip.pending')),
              pill('done', 'check', counts.done, t('chip.done')),
            ),
          );
        }

        /** One Session row: state capsule, title, work directory.
         *  Unread capsules are buttons marking the Session read in place
         *  (no navigation); the rest of the row still opens the Session.
         *  `ago` renders a coarse "how long ago" label ahead of the capsule. */
        function SessionRow({ item, t, onOpen, rowProps, ago }) {
          const st = statusOf(item, t);
          const dir = item.dir || '';
          // Keep the tail of long paths readable; the hover bubble carries the full path.
          const shortDir = dir.length > 44 ? `…${dir.slice(-43)}` : dir;
          const markable = st.kind === 'unread' || st.kind === 'failed';
          const capsuleProps = markable ? {
            type: 'button',
            className: 'dsf-state dsf-state-' + st.kind,
            title: t('action.markRead'),
            'aria-label': `${st.label} · ${t('action.markRead')}`,
            onClick: (event) => {
              event.stopPropagation();
              markRead(item.id);
            },
          } : {
            className: 'dsf-state dsf-state-' + st.kind,
            role: 'img',
            'aria-label': st.label,
          };
          const capsule = h(markable ? 'button' : 'span', capsuleProps,
            h('svg', { viewBox: '0 0 24 24', width: 10, height: 10, 'aria-hidden': true, focusable: false },
              ICONS[ICON_SHAPE[st.kind]]),
            h('span', null, st.label),
          );
          return h('div', { className: 'dsf-row', ...(rowProps || {}) },
            ago ? h('span', { className: 'dsf-ago' }, ago) : null,
            capsule,
            h('button', {
              type: 'button', className: 'dsf-row-main',
              onClick: () => onOpen(item.id),
            },
              h('span', { className: 'dsf-title' }, item.row.displayTitle),
              dir ? h('span', { className: 'dsf-path' }, shortDir) : null,
            ),
          );
        }

        function Section({ title, count, text, children }) {
          return h('div', { className: 'dsf-section' },
            h('div', { className: 'dsf-section-title' },
              title,
              count > 0 ? h('span', { className: 'dsf-section-count' }, `(${count})`) : null,
            ),
            count > 0 ? children : h('div', { className: 'dsf-empty' }, text),
          );
        }

        /**
         * Persistent quick entry on the New-session row (outside the scroll
         * region, so it stays above the workspace area). Rendered as a
         * fragment beside the shell's children so the row's flex geometry
         * (button flex:1, gap 6px) stays intact.
         */
        function FocusQuickButton({ wide, children, useWorkspaces, useSessions, useSessionStatus }) {
          const t = ctx.locale.bind(NS);
          const shown = React.useSyncExternalStore(subscribePref, getPref, getPref);
          // All hooks run unconditionally: an early return before them would
          // change the hook count between renders and crash the layer.
          const workspaces = useWorkspaces(snapshot => snapshot);
          const sessions = useSessions(snapshot => snapshot);
          const status = useSessionStatus(snapshot => snapshot);
          if (!wide || !shown) return h(React.Fragment, null, children);
          const counts = computeFocus(workspaces, sessions, status).counts;
          const flagged = counts.running + counts.attention;
          return h(React.Fragment, null,
            children,
            h('button', {
              type: 'button', className: 'dsf-quick',
              'aria-label': t('panel.label'), 'data-tip': t('panel.label'),
              onClick: () => ctx.layout.selectPanel(PANEL_ID),
            },
              h('svg', { viewBox: '0 0 36 36', width: 14, height: 14, 'aria-hidden': true, focusable: false },
                h('rect', { x: 6, y: 8.2, width: 15, height: 3.4, rx: 1.7, fill: '#77809B' }),
                h('rect', { x: 6, y: 16.3, width: 15, height: 3.4, rx: 1.7, fill: '#77809B' }),
                h('rect', { x: 6, y: 24.4, width: 15, height: 3.4, rx: 1.7, fill: '#77809B' }),
                h('circle', { cx: 27, cy: 18, r: 4.5, fill: '#E0A33E' })),
              flagged > 0 ? h('span', { className: 'dsf-quick-badge' }, flagged > 99 ? '99+' : String(flagged)) : null,
            ),
          );
        }

        /** General Settings row: the quick-entry visibility switch. */
        function QuickEntrySetting() {
          const t = ctx.locale.bind(NS);
          const shown = React.useSyncExternalStore(subscribePref, getPref, getPref);
          return h('div', { className: 'dsf-setting-row' },
            h('div', { className: 'dsf-setting-copy' },
              h('div', { className: 'dsf-setting-title' }, t('settings.quickEntry')),
              h('div', { className: 'dsf-setting-desc' }, t('settings.quickEntryDesc')),
            ),
            h('button', {
              type: 'button', role: 'switch', 'aria-checked': shown ? 'true' : 'false',
              'aria-label': t('settings.quickEntry'),
              className: 'dsf-switch' + (shown ? ' dsf-switch-on' : ''),
              onClick: () => setPref(!shown),
            }, h('span', { className: 'dsf-switch-knob' })),
          );
        }

        function openSession(sessionId) {
          try {
            ctx.uiWorkspace.openSession(sessionId);
          } catch (error) {
            console.warn('session-focus: failed to open session', sessionId, error);
          }
        }

        /** Mark a Session read in place through the shared reading remote.
         *  The Host clamps throughTurn to its known completion, so an
         *  unbounded position clears the unread reminder without guessing
         *  the turn count; a refused mark is logged and leaves state alone. */
        function markRead(sessionId) {
          ctx.remote.sessionStatus
            .mark(sessionId, { type: 'read', throughTurn: Number.MAX_SAFE_INTEGER })
            .then((result) => {
              if (result !== undefined && result.ok === false) {
                console.warn('session-focus: mark read refused', sessionId, result.error);
              }
            })
            .catch((error) => console.warn('session-focus: mark read failed', sessionId, error));
        }

        /** The main-column panel: pinned first, then sessions needing attention. */
        function FocusPanel(props) {
          const t = props.t || ((key) => key);
          const [tip, setTip] = React.useState(null);
          const Portal = typeof props.useDocumentPortal === 'function' ? props.useDocumentPortal() : null;
          const showTip = (dir, label, rect) => {
            if (dir || label) setTip({ dir, label, top: rect.top, bottom: rect.bottom, right: rect.right });
          };
          const hideTip = () => setTip(null);
          const rowProps = (dir, label) => ({
            onMouseEnter: (event) => showTip(dir, label, event.currentTarget.getBoundingClientRect()),
            onMouseLeave: hideTip,
            onFocus: (event) => showTip(dir, label, event.currentTarget.getBoundingClientRect()),
            onBlur: hideTip,
          });
          const workspaces = props.useWorkspaces(snapshot => snapshot);
          const sessions = props.useSessions(snapshot => snapshot);
          const status = props.useSessionStatus(snapshot => snapshot);
          if (workspaces.state === 'error') {
            return h('div', { className: 'dsf-panel' },
              h('div', { className: 'dsf-header' }, t('panel.label')),
              h('div', { className: 'dsf-empty' }, t('state.error')),
            );
          }
          const { pinned, attention, recent } = computeFocus(workspaces, sessions, status);
          const loading = workspaces.state === 'loading' || workspaces.phase === 'pending';
          const busyText = loading ? t('state.loading') : '';
          const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
          const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
          const above = tip !== null && tip.top > 120;
          return h('div', { className: 'dsf-panel' },
            h('div', { className: 'dsf-header' }, t('panel.label')),
            h(Section, {
              title: t('section.pinned'), count: pinned.length,
              text: pinned.length === 0 && busyText !== '' ? busyText : t('empty.pinned'),
            },
              pinned.map(item => h(SessionRow, { key: item.id, item, t, onOpen: openSession, rowProps: rowProps(item.dir, statusOf(item, t).label) })),
            ),
            h(Section, {
              title: t('section.attention'), count: attention.length,
              text: attention.length === 0 && busyText !== '' ? busyText : t('empty.attention'),
            },
              attention.map(item => h(SessionRow, { key: item.id, item, t, onOpen: openSession, rowProps: rowProps(item.dir, statusOf(item, t).label) })),
            ),
            recent.length > 0 ? h(Section, {
              title: t('section.recent'), count: recent.length, emptyText: '',
            },
              recent.map(item => h(SessionRow, {
                key: item.id, item, t, onOpen: openSession,
                ago: agoLabel(Date.now() - (item.row.updatedAt || 0), t),
                rowProps: rowProps(item.dir, statusOf(item, t).label),
              })),
            ) : null,
            tip !== null && Portal !== null ? h(Portal, null, h('div', {
              className: 'dsf-tip', role: 'tooltip',
              // Right-anchored so the shrink-to-fit width measures from the
              // viewport's left edge, never collapsing against a near-edge `left`.
              style: {
                right: Math.max(16, vw - tip.right),
                ...(above ? { bottom: vh - tip.top + 6 } : { top: tip.bottom + 6 }),
              },
            }, h(React.Fragment, null,
              tip.label ? h('div', { className: 'dsf-tip-status' }, tip.label) : null,
              tip.dir ? h('div', { className: 'dsf-tip-path' }, tip.dir) : null,
            ))) : null,
          );
        }

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: PANEL_ID, order: 30,
          label: () => ctx.locale.bind(NS)('panel.label'),
        }, FocusIcon));

        ctx.slots.inject('sidebar.panellist.trailing', () => ctx.slots.register({
          name: 'sidebar.panellist.trailing', id: PANEL_ID, order: 30,
        }, StatusPills));

        ctx.slots.inject('sidebar.session.action', () => ctx.slots.register({
          name: 'sidebar.session.action', id: PANEL_ID, order: 10,
        }, FocusQuickButton));

        ctx.slots.inject('settings.general.item', () => ctx.slots.register({
          name: 'settings.general.item', id: 'session-focus-quick', order: 20,
          label: () => ctx.locale.bind(NS)('settings.quickEntry'),
        }, QuickEntrySetting));

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main', key: PANEL_ID, locale: NS,
        }, FocusPanel));
      },
    };
  },
});
