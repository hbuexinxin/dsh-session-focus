window.__ModuleLoader__.load({
  id: 'dsh-session-focus',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const PANEL_ID = 'session-focus';
    const NS = 'sessionFocus';

    // ------------------------------------------------------------------
    // Dictionaries (the key-set source of truth is the Simplified Chinese set)
    // ------------------------------------------------------------------
    const zh = {
      'panel.label': '会话聚焦',
      'section.pinned': '置顶',
      'section.attention': '需要关注',
      'chip.running': '正在回答',
      'chip.pending': '等待交互',
      'chip.unread': '未读',
      'chip.done': '已完成',
      'empty.pinned': '没有置顶的会话',
      'empty.attention': '没有需要关注的会话',
      'state.loading': '正在加载…',
      'state.error': '工作区数据加载失败',
    };
    const en = {
      'panel.label': 'Session focus',
      'section.pinned': 'Pinned',
      'section.attention': 'Needs attention',
      'chip.running': 'Answering',
      'chip.pending': 'Waiting',
      'chip.unread': 'Unread',
      'chip.done': 'Done',
      'empty.pinned': 'No pinned sessions',
      'empty.attention': 'Nothing needs attention',
      'state.loading': 'Loading…',
      'state.error': 'Workspace data failed to load',
    };
    const ja = {
      'panel.label': '注目セッション',
      'section.pinned': 'ピン留め',
      'section.attention': '要対応',
      'chip.running': '応答中',
      'chip.pending': '待機中',
      'chip.unread': '未読',
      'chip.done': '完了',
      'empty.pinned': 'ピン留めのセッションはありません',
      'empty.attention': '要対応のセッションはありません',
      'state.loading': '読み込み中…',
      'state.error': 'ワークスペースデータを読み込めませんでした',
    };
    const es = {
      'panel.label': 'Sesiones destacadas',
      'section.pinned': 'Fijadas',
      'section.attention': 'Requieren atención',
      'chip.running': 'Respondiendo',
      'chip.pending': 'En espera',
      'chip.unread': 'No leídas',
      'chip.done': 'Completada',
      'empty.pinned': 'No hay sesiones fijadas',
      'empty.attention': 'Ninguna sesión requiere atención',
      'state.loading': 'Cargando…',
      'state.error': 'No se pudieron cargar los datos del espacio de trabajo',
    };
    const fr = {
      'panel.label': 'Sessions suivies',
      'section.pinned': 'Épinglées',
      'section.attention': 'Nécessitent une attention',
      'chip.running': 'En cours de réponse',
      'chip.pending': 'En attente',
      'chip.unread': 'Non lues',
      'chip.done': 'Terminée',
      'empty.pinned': 'Aucune session épinglée',
      'empty.attention': 'Aucune session ne nécessite une attention',
      'state.loading': 'Chargement…',
      'state.error': 'Échec du chargement des données de l\'espace de travail',
    };
    const de = {
      'panel.label': 'Beobachtete Sitzungen',
      'section.pinned': 'Angeheftet',
      'section.attention': 'Braucht Aufmerksamkeit',
      'chip.running': 'antwortet',
      'chip.pending': 'Wartet',
      'chip.unread': 'Ungelesen',
      'chip.done': 'Abgeschlossen',
      'empty.pinned': 'Keine angehefteten Sitzungen',
      'empty.attention': 'Keine Sitzung braucht Aufmerksamkeit',
      'state.loading': 'Wird geladen…',
      'state.error': 'Die Arbeitsbereichsdaten konnten nicht geladen werden',
    };
    const ru = {
      'panel.label': 'Отслеживаемые сессии',
      'section.pinned': 'Закреплённые',
      'section.attention': 'Требуют внимания',
      'chip.running': 'Отвечает',
      'chip.pending': 'Ожидание',
      'chip.unread': 'Не прочитано',
      'chip.done': 'Завершено',
      'empty.pinned': 'Нет закреплённых сессий',
      'empty.attention': 'Нет сессий, требующих внимания',
      'state.loading': 'Загрузка…',
      'state.error': 'Не удалось загрузить данные рабочего пространства',
    };
    const pt = {
      'panel.label': 'Sessões em foco',
      'section.pinned': 'Fixadas',
      'section.attention': 'Precisam de atenção',
      'chip.running': 'Respondendo',
      'chip.pending': 'Aguardando',
      'chip.unread': 'Não lidas',
      'chip.done': 'Concluída',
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
     * `flagged` counts every Session needing attention, pinned or not, and
     * drives the sidebar badge.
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
      let flagged = 0;
      for (const id of workspaces.pinnedSessionIds || []) {
        if (!eligible(id, byId, archived)) continue;
        const row = byId[id];
        const item = Object.assign({ id, row, dir: dirOf(id, row) }, flagsFor(id, row, status));
        if (item.needsAttention) flagged++;
        pinned.push(item);
      }
      const pinnedSet = new Set(pinned.map(item => item.id));
      const attention = [];
      for (const id of sessions.ids || []) {
        if (pinnedSet.has(id) || !eligible(id, byId, archived)) continue;
        const row = byId[id];
        if (isSubagent(row)) continue;
        const item = Object.assign({ id, row, dir: dirOf(id, row) }, flagsFor(id, row, status));
        if (!item.needsAttention) continue;
        flagged++;
        attention.push(item);
      }
      attention.sort((a, b) => (b.row.updatedAt || 0) - (a.row.updatedAt || 0));
      return { pinned, attention, flagged };
    }

    const CSS = [
      '.dsf-panel{display:flex;flex-direction:column;height:100%;overflow-y:auto;box-sizing:border-box;padding:16px 10px 32px;color:var(--dsw-alias-label-primary);}',
      '.dsf-header{font-size:15px;font-weight:600;padding:0 8px 12px;}',
      '.dsf-section{margin-bottom:18px;}',
      '.dsf-section-title{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary);padding:4px 8px;}',
      '.dsf-section-count{font-weight:400;}',
      '.dsf-row{display:flex;align-items:center;gap:8px;width:100%;padding:7px 8px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;text-align:left;cursor:pointer;}',
      '.dsf-row:hover{background:var(--dsw-alias-bg-layer-2);}',
      '.dsf-row:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px;}',
      '.dsf-slot{flex:0 0 58px;display:flex;align-items:center;}',
      '.dsf-title{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.dsf-path{flex:0 1 auto;min-width:0;max-width:40%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:var(--dsw-alias-label-secondary);font-size:11px;}',
      '.dsf-pill{flex:none;font-size:11px;line-height:1;padding:3px 6px;border-radius:999px;border:1px solid transparent;white-space:nowrap;}',
      '.dsf-pill-running{color:var(--dsw-alias-state-success-primary);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 12%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,transparent);}',
      '.dsf-pill-pending{color:var(--dsw-alias-state-warn-primary);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 40%,transparent);}',
      '.dsf-pill-unread{color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent);}',
      '.dsf-pill-failed{color:var(--dsw-alias-state-error-primary);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 12%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 40%,transparent);}',
      '.dsf-pill-done{color:var(--dsw-alias-label-secondary);background:color-mix(in srgb,var(--dsw-alias-label-secondary) 12%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-label-secondary) 30%,transparent);}',
      '.dsf-empty{font-size:12px;color:var(--dsw-alias-label-secondary);padding:4px 8px;}',
      '.dsf-tip{position:fixed;z-index:60;max-width:min(420px,calc(100vw - 32px));max-height:35vh;overflow:hidden;padding:8px 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);font-size:12px;line-height:1.5;white-space:normal;overflow-wrap:anywhere;pointer-events:none;}',
      '.dsf-badge{font-size:11px;line-height:1;padding:2px 5px;border-radius:999px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);}',
      '.dsf-badge-dot{display:inline-block;width:7px;height:7px;border-radius:999px;background:var(--dsw-alias-state-warn-primary);}',
    ].join('\n');

    // ------------------------------------------------------------------
    // Plugin
    // ------------------------------------------------------------------
    return {
      inject: ['slots', 'locale', 'uiWorkspace'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en, ja, es, fr, de, ru, pt }), 'dsh-session-focus: dictionaries');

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

        /**
         * Trailing count badge: how many Sessions need attention right now.
         * The expanded row shows a count pill; the collapsed rail only room
         * for a small dot. It renders inside the row's button and holds no
         * interactive elements.
         */
        function AttentionBadge(props) {
          const workspaces = props.useWorkspaces(snapshot => snapshot);
          const sessions = props.useSessions(snapshot => snapshot);
          const status = props.useSessionStatus(snapshot => snapshot);
          const flagged = computeFocus(workspaces, sessions, status).flagged;
          if (!flagged) return null;
          return h(React.Fragment, null,
            h('style', null, CSS),
            props.wide === false
              ? h('span', { className: 'dsf-badge-dot', 'aria-hidden': true })
              : h('span', { className: 'dsf-badge' }, flagged > 99 ? '99+' : String(flagged)),
          );
        }

        /** Status capsule priority: answering > waiting > unread > done. */
        function pillFor(item, t) {
          if (item.running) return { cls: 'dsf-pill-running', text: t('chip.running') };
          if (item.pending) return { cls: 'dsf-pill-pending', text: t('chip.pending') };
          if (item.unread) {
            return item.failed
              ? { cls: 'dsf-pill-failed', text: t('chip.unread') }
              : { cls: 'dsf-pill-unread', text: t('chip.unread') };
          }
          return { cls: 'dsf-pill-done', text: t('chip.done') };
        }

        /** One Session row: capsule slot, title, and the trailing work directory. */
        function SessionRow({ item, t, onOpen, rowProps }) {
          const pill = pillFor(item, t);
          const dir = item.dir || '';
          // Keep the tail of long paths readable; the hover bubble carries the full path.
          const shortDir = dir.length > 44 ? `…${dir.slice(-43)}` : dir;
          return h('button', {
            type: 'button', className: 'dsf-row',
            onClick: () => onOpen(item.id),
            ...(rowProps || {}),
          },
            h('span', { className: 'dsf-slot' },
              h('span', { className: 'dsf-pill ' + pill.cls }, pill.text)),
            h('span', { className: 'dsf-title' }, item.row.displayTitle),
            dir ? h('span', { className: 'dsf-path' }, shortDir) : null,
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

        function openSession(sessionId) {
          try {
            ctx.uiWorkspace.openSession(sessionId);
          } catch (error) {
            console.warn('session-focus: failed to open session', sessionId, error);
          }
        }

        /** The main-column panel: pinned first, then sessions needing attention. */
        function FocusPanel(props) {
          const t = props.t || ((key) => key);
          const [tip, setTip] = React.useState(null);
          const Portal = typeof props.useDocumentPortal === 'function' ? props.useDocumentPortal() : null;
          const showTip = (dir, rect) => {
            if (dir) setTip({ dir, top: rect.top, bottom: rect.bottom, right: rect.right });
          };
          const hideTip = () => setTip(null);
          const rowProps = (dir) => ({
            onMouseEnter: (event) => showTip(dir, event.currentTarget.getBoundingClientRect()),
            onMouseLeave: hideTip,
            onFocus: (event) => showTip(dir, event.currentTarget.getBoundingClientRect()),
            onBlur: hideTip,
          });
          const workspaces = props.useWorkspaces(snapshot => snapshot);
          const sessions = props.useSessions(snapshot => snapshot);
          const status = props.useSessionStatus(snapshot => snapshot);
          if (workspaces.state === 'error') {
            return h('div', { className: 'dsf-panel' },
              h('style', null, CSS),
              h('div', { className: 'dsf-header' }, t('panel.label')),
              h('div', { className: 'dsf-empty' }, t('state.error')),
            );
          }
          const { pinned, attention } = computeFocus(workspaces, sessions, status);
          const loading = workspaces.state === 'loading' || workspaces.phase === 'pending';
          const busyText = loading ? t('state.loading') : '';
          const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
          const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
          const above = tip !== null && tip.top > 120;
          return h('div', { className: 'dsf-panel' },
            h('style', null, CSS),
            h('div', { className: 'dsf-header' }, t('panel.label')),
            h(Section, {
              title: t('section.pinned'), count: pinned.length,
              text: pinned.length === 0 && busyText !== '' ? busyText : t('empty.pinned'),
            },
              pinned.map(item => h(SessionRow, { key: item.id, item, t, onOpen: openSession, rowProps: rowProps(item.dir) })),
            ),
            h(Section, {
              title: t('section.attention'), count: attention.length,
              text: attention.length === 0 && busyText !== '' ? busyText : t('empty.attention'),
            },
              attention.map(item => h(SessionRow, { key: item.id, item, t, onOpen: openSession, rowProps: rowProps(item.dir) })),
            ),
            tip !== null && Portal !== null ? h(Portal, null, h('div', {
              className: 'dsf-tip', role: 'tooltip',
              // Right-anchored so the shrink-to-fit width measures from the
              // viewport's left edge, never collapsing against a near-edge `left`.
              style: {
                right: Math.max(16, vw - tip.right),
                ...(above ? { bottom: vh - tip.top + 6 } : { top: tip.bottom + 6 }),
              },
            }, tip.dir)) : null,
          );
        }

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: PANEL_ID, order: 30,
          label: () => ctx.locale.bind(NS)('panel.label'),
        }, FocusIcon));

        ctx.slots.inject('sidebar.panellist.trailing', () => ctx.slots.register({
          name: 'sidebar.panellist.trailing', id: PANEL_ID, order: 30,
        }, AttentionBadge));

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main', key: PANEL_ID, locale: NS,
        }, FocusPanel));
      },
    };
  },
});
