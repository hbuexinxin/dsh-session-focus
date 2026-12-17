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

    // ------------------------------------------------------------------
    // Mini Markdown renderer for the excerpt bubble: the preview renders
    // like conversation prose (headings, lists, fences, inline marks)
    // without loading any Harness client package.
    // ------------------------------------------------------------------
    const INLINE_RE = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;

    function inlineNodes(text, keyBase) {
      const nodes = [];
      let last = 0;
      let i = 0;
      let m;
      INLINE_RE.lastIndex = 0;
      while ((m = INLINE_RE.exec(text)) !== null) {
        if (m.index > last) nodes.push(h('span', { key: `${keyBase}-t${i++}` }, text.slice(last, m.index)));
        const tok = m[0];
        if (tok.startsWith('**')) nodes.push(h('strong', { key: `${keyBase}-b${i++}` }, tok.slice(2, -2)));
        else if (tok.startsWith('`')) nodes.push(h('code', { key: `${keyBase}-c${i++}`, className: 'dsf-md-inline' }, tok.slice(1, -1)));
        else nodes.push(h('em', { key: `${keyBase}-i${i++}` }, tok.slice(1, -1)));
        last = INLINE_RE.lastIndex;
      }
      if (last < text.length) nodes.push(h('span', { key: `${keyBase}-t${i++}` }, text.slice(last)));
      return nodes;
    }

    function splitRow(line) {
      let s = line.trim();
      if (s.startsWith('|')) s = s.slice(1);
      if (s.endsWith('|')) s = s.slice(0, -1);
      return s.split('|').map((cell) => cell.trim());
    }

    /** A Markdown separator row: only pipes, dashes, colons, spaces. */
    function isTableSep(line) {
      return line !== undefined && line.includes('-') && /^[\s|:-]+$/.test(line);
    }

    function markdownNodes(text) {
      const lines = String(text).split('\n');
      const out = [];
      let i = 0;
      let key = 0;
      while (i < lines.length) {
        const line = lines[i];
        if (/^```/.test(line)) {
          const buf = [];
          i++;
          while (i < lines.length && !/^```/.test(lines[i])) { buf.push(lines[i]); i++; }
          i++;
          out.push(h('pre', { key: `k${key++}`, className: 'dsf-md-pre' }, buf.join('\n')));
          continue;
        }
        const heading = /^(#{1,4})\s+(.*)$/.exec(line);
        if (heading) {
          out.push(h('div', { key: `k${key++}`, className: 'dsf-md-h' }, inlineNodes(heading[2], `h${key}`)));
          i++;
          continue;
        }
        const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
        if (line.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
          const headerCells = splitRow(line);
          i += 2;
          const rows = [];
          while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
            rows.push(splitRow(lines[i]));
            i++;
          }
          out.push(h('div', { key: `k${key++}`, className: 'dsf-md-tablewrap' },
            h('table', { className: 'dsf-md-table' },
              h('thead', null, h('tr', null,
                headerCells.map((cell, ci) => h('th', { key: `th${ci}` }, inlineNodes(cell, `th${ci}`))))),
              h('tbody', null, rows.map((row, ri) => h('tr', { key: `tr${ri}` },
                row.map((cell, ci) => h('td', { key: `td${ri}-${ci}` }, inlineNodes(cell, `td${ri}-${ci}`)))))),
            ),
          ));
          continue;
        }
        if (bullet) {
          while (i < lines.length) {
            const b = /^\s*[-*]\s+(.*)$/.exec(lines[i]);
            if (!b) break;
            out.push(h('div', { key: `k${key++}`, className: 'dsf-md-li' },
              h('span', { className: 'dsf-md-dot', 'aria-hidden': true }, '•'),
              inlineNodes(b[1], `l${key}`)));
            i++;
          }
          continue;
        }
        const ordered = /^\s*(\d+)[.)]\s+(.*)$/.exec(line);
        if (ordered) {
          while (i < lines.length) {
            const o = /^\s*(\d+)[.)]\s+(.*)$/.exec(lines[i]);
            if (!o) break;
            out.push(h('div', { key: `k${key++}`, className: 'dsf-md-li' },
              h('span', { className: 'dsf-md-dot', 'aria-hidden': true }, `${o[1]}.`),
              inlineNodes(o[2], `o${key}`)));
            i++;
          }
          continue;
        }
        if (line.trim() === '') {
          out.push(h('div', { key: `k${key++}`, className: 'dsf-md-gap' }));
          i++;
          continue;
        }
        out.push(h('div', { key: `k${key++}`, className: 'dsf-md-p' }, inlineNodes(line, `p${key}`)));
        i++;
      }
      return out;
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

    // Quick-button popover: one shared, non-modal floating list anchored to
    // whichever shortcut opened it. Trigger buttons toggle it; a single
    // overlay entry renders it so the current conversation stays mounted.
    const POPOVER_ID = 'dsf-focus-popover';
    const popoverListeners = new Set();
    let popoverState = null;
    function getPopoverState() {
      return popoverState;
    }
    function subscribePopover(listener) {
      popoverListeners.add(listener);
      return () => popoverListeners.delete(listener);
    }
    function setPopoverState(next) {
      if (popoverState === next) return;
      popoverState = next;
      for (const listener of popoverListeners) listener();
    }
    function closePopover() {
      setPopoverState(null);
    }
    function togglePopover(anchorKey, trigger) {
      if (popoverState !== null && popoverState.key === anchorKey) {
        closePopover();
        return;
      }
      setPopoverState({ key: anchorKey, trigger });
    }

    // ------------------------------------------------------------------
    // Dictionaries (the key-set source of truth is the Simplified Chinese set)
    // ------------------------------------------------------------------
    const zh = {
      'panel.label': '会话聚焦',
      'popover.close': '关闭',
      'section.pinned': '置顶',
      'section.attention': '需要关注',
      'section.recent': '最近完成',
      'chip.running': '正在回答',
      'chip.pending': '等待交互',
      'chip.unread': '未读',
      'chip.done': '已完成',
      'chip.subagent': '子智能体运行中',
      'chip.jobs': '后台任务运行中',
      'chip.busy': '后台仍在运行',
      'activity.running': '后台运行中',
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
      'excerpt.empty': '暂无生成内容',
      'excerpt.hint': '生成内容在每次提交后更新',
      'excerpt.scroll': '滚动查看全部',
      'excerpt.clipped': '… 更早的内容已省略',
      'empty.pinned': '没有置顶的会话',
      'empty.attention': '没有需要关注的会话',
      'state.loading': '正在加载…',
      'state.error': '工作区数据加载失败',
    };
    const en = {
      'panel.label': 'Session focus',
      'popover.close': 'Close',
      'section.pinned': 'Pinned',
      'section.attention': 'Needs attention',
      'section.recent': 'Recently completed',
      'chip.running': 'Answering',
      'chip.pending': 'Waiting',
      'chip.unread': 'Unread',
      'chip.done': 'Done',
      'chip.subagent': 'Subagent running',
      'chip.jobs': 'Background task running',
      'chip.busy': 'Background work running',
      'activity.running': 'Background running',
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
      'excerpt.empty': 'No generated content yet',
      'excerpt.hint': 'Content refreshes after each committed turn',
      'excerpt.scroll': 'Scroll to see all',
      'excerpt.clipped': '… Earlier content omitted',
      'empty.pinned': 'No pinned sessions',
      'empty.attention': 'Nothing needs attention',
      'state.loading': 'Loading…',
      'state.error': 'Workspace data failed to load',
    };
    const ja = {
      'panel.label': '注目セッション',
      'popover.close': '閉じる',
      'section.pinned': 'ピン留め',
      'section.attention': '要対応',
      'section.recent': '最近完了',
      'chip.running': '応答中',
      'chip.pending': '待機中',
      'chip.unread': '未読',
      'chip.done': '完了',
      'chip.subagent': 'サブエージェント実行中',
      'chip.jobs': 'バックグラウンドタスク実行中',
      'chip.busy': 'バックグラウンド処理実行中',
      'activity.running': 'バックグラウンド実行中',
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
      'excerpt.empty': '生成コンテンツはまだありません',
      'excerpt.hint': 'コンテンツは各コミット後に更新されます',
      'excerpt.scroll': 'スクロールしてすべて表示',
      'excerpt.clipped': '… 以前の内容は省略されました',
      'empty.pinned': 'ピン留めのセッションはありません',
      'empty.attention': '要対応のセッションはありません',
      'state.loading': '読み込み中…',
      'state.error': 'ワークスペースデータを読み込めませんでした',
    };
    const es = {
      'panel.label': 'Sesiones destacadas',
      'popover.close': 'Cerrar',
      'section.pinned': 'Fijadas',
      'section.attention': 'Requieren atención',
      'section.recent': 'Completadas recientemente',
      'chip.running': 'Respondiendo',
      'chip.pending': 'En espera',
      'chip.unread': 'No leídas',
      'chip.done': 'Completada',
      'chip.subagent': 'Subagente en ejecución',
      'chip.jobs': 'Tarea en segundo plano en ejecución',
      'chip.busy': 'Trabajo en segundo plano en ejecución',
      'activity.running': 'Segundo plano en ejecución',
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
      'excerpt.empty': 'Aún no hay contenido generado',
      'excerpt.hint': 'El contenido se actualiza tras cada turno confirmado',
      'excerpt.scroll': 'Desplázate para ver todo',
      'excerpt.clipped': '… Se omitió el contenido anterior',
      'empty.pinned': 'No hay sesiones fijadas',
      'empty.attention': 'Ninguna sesión requiere atención',
      'state.loading': 'Cargando…',
      'state.error': 'No se pudieron cargar los datos del espacio de trabajo',
    };
    const fr = {
      'panel.label': 'Sessions suivies',
      'popover.close': 'Fermer',
      'section.pinned': 'Épinglées',
      'section.attention': 'Nécessitent une attention',
      'section.recent': 'Récemment terminées',
      'chip.running': 'En cours de réponse',
      'chip.pending': 'En attente',
      'chip.unread': 'Non lues',
      'chip.done': 'Terminée',
      'chip.subagent': 'Sous-agent en cours',
      'chip.jobs': 'Tâche en arrière-plan en cours',
      'chip.busy': 'Travail en arrière-plan en cours',
      'activity.running': 'Arrière-plan en cours',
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
      'excerpt.empty': 'Aucun contenu généré pour l\'instant',
      'excerpt.hint': 'Le contenu s\'actualise après chaque tour confirmé',
      'excerpt.scroll': 'Faites défiler pour tout voir',
      'excerpt.clipped': '… Le contenu précédent est omis',
      'empty.pinned': 'Aucune session épinglée',
      'empty.attention': 'Aucune session ne nécessite une attention',
      'state.loading': 'Chargement…',
      'state.error': 'Échec du chargement des données de l\'espace de travail',
    };
    const de = {
      'panel.label': 'Beobachtete Sitzungen',
      'popover.close': 'Schließen',
      'section.pinned': 'Angeheftet',
      'section.attention': 'Braucht Aufmerksamkeit',
      'section.recent': 'Kürzlich abgeschlossen',
      'chip.running': 'antwortet',
      'chip.pending': 'Wartet',
      'chip.unread': 'Ungelesen',
      'chip.done': 'Abgeschlossen',
      'chip.subagent': 'Subagent läuft',
      'chip.jobs': 'Hintergrundaufgabe läuft',
      'chip.busy': 'Hintergrundarbeit läuft',
      'activity.running': 'Hintergrund läuft',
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
      'excerpt.empty': 'Noch keine generierten Inhalte',
      'excerpt.hint': 'Inhalte werden nach jedem bestätigten Durchgang aktualisiert',
      'excerpt.scroll': 'Zum Anzeigen aller Inhalte scrollen',
      'excerpt.clipped': '… Frühere Inhalte wurden ausgelassen',
      'empty.pinned': 'Keine angehefteten Sitzungen',
      'empty.attention': 'Keine Sitzung braucht Aufmerksamkeit',
      'state.loading': 'Wird geladen…',
      'state.error': 'Die Arbeitsbereichsdaten konnten nicht geladen werden',
    };
    const ru = {
      'panel.label': 'Отслеживаемые сессии',
      'popover.close': 'Закрыть',
      'section.pinned': 'Закреплённые',
      'section.attention': 'Требуют внимания',
      'section.recent': 'Недавно завершённые',
      'chip.running': 'Отвечает',
      'chip.pending': 'Ожидание',
      'chip.unread': 'Не прочитано',
      'chip.done': 'Завершено',
      'chip.subagent': 'Субагент выполняется',
      'chip.jobs': 'Фоновая задача выполняется',
      'chip.busy': 'Фоновая работа выполняется',
      'activity.running': 'Фоновая работа',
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
      'excerpt.empty': 'Пока нет сгенерированного содержимого',
      'excerpt.hint': 'Содержимое обновляется после каждого подтверждённого хода',
      'excerpt.scroll': 'Прокрутите, чтобы увидеть всё',
      'excerpt.clipped': '… Предыдущее содержимое опущено',
      'empty.pinned': 'Нет закреплённых сессий',
      'empty.attention': 'Нет сессий, требующих внимания',
      'state.loading': 'Загрузка…',
      'state.error': 'Не удалось загрузить данные рабочего пространства',
    };
    const pt = {
      'panel.label': 'Sessões em foco',
      'popover.close': 'Fechar',
      'section.pinned': 'Fixadas',
      'section.attention': 'Precisam de atenção',
      'section.recent': 'Concluídas recentemente',
      'chip.running': 'Respondendo',
      'chip.pending': 'Aguardando',
      'chip.unread': 'Não lidas',
      'chip.done': 'Concluída',
      'chip.subagent': 'Subagente em execução',
      'chip.jobs': 'Tarefa em segundo plano em execução',
      'chip.busy': 'Trabalho em segundo plano em execução',
      'activity.running': 'Segundo plano em execução',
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
      'excerpt.empty': 'Ainda não há conteúdo gerado',
      'excerpt.hint': 'O conteúdo atualiza após cada turno confirmado',
      'excerpt.scroll': 'Role para ver tudo',
      'excerpt.clipped': '… Conteúdo anterior omitido',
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

    /**
     * Background work still running under one Session: active background jobs
     * (from the Host-folded job lifecycle projection) plus running subagent
     * descendants. The subagent walk mirrors DSH's own activity traversal:
     * membership comes from parent-owned subagentCatalog projections and live
     * state from the status table, with the Session row as fallback.
     */
    function activityOf(id, sessions, status) {
      const byId = sessions && sessions.byId ? sessions.byId : {};
      const projections = sessions && sessions.projectionsBySession ? sessions.projectionsBySession : {};
      const jobsOf = (sessionId) => {
        const snapshot = projections[sessionId];
        let value = snapshot && snapshot.values ? snapshot.values['sessionFocus.activity'] : undefined;
        if (value === undefined) {
          const row = byId[sessionId];
          value = row && row.projectionValues ? row.projectionValues['sessionFocus.activity'] : undefined;
        }
        return value && Array.isArray(value.activeJobs) ? value.activeJobs.length : 0;
      };
      const seen = new Set([id]);
      let subagents = 0;
      let jobs = jobsOf(id);
      const visit = (parentId) => {
        const snapshot = projections[parentId];
        const catalog = snapshot && snapshot.values ? snapshot.values.subagentCatalog : undefined;
        if (!Array.isArray(catalog)) return;
        for (const entry of catalog) {
          if (!entry || typeof entry.id !== 'string' || seen.has(entry.id) || entry.mode === 'external') continue;
          seen.add(entry.id);
          const row = byId[entry.id];
          const current = status && typeof status.get === 'function' ? status.get(entry.id) : undefined;
          const running = current !== undefined && current.running !== undefined
            ? current.running
            : row !== undefined ? row.running : undefined;
          if (running === true) subagents++;
          // Only this Session's own jobs count as background tasks here:
          // a running subagent's shell calls are part of that subagent's
          // work and already show up through the subagent count above.
          visit(entry.id);
        }
      };
      visit(id);
      return { subagents, jobs };
    }

    /** Per-Session flags from the shared status table, with the row fallback for running. */
    function flagsFor(id, row, status, sessions) {
      const current = status.get(id);
      const running = row.running === true || (current !== undefined && current.running === true);
      const pending = current !== undefined && current.pendingInteraction !== undefined;
      const unread = current !== undefined && current.completionUnread === true;
      const failed = current !== undefined && current.completionFailed === true;
      const { subagents, jobs } = activityOf(id, sessions, status);
      const background = subagents > 0 || jobs > 0;
      return {
        running, pending, unread, failed, subagents, jobs, background,
        needsAttention: running || pending || unread,
      };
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
        pinned.push(Object.assign({ id, row, dir: dirOf(id, row) }, flagsFor(id, row, status, sessions)));
      }
      const pinnedSet = new Set(pinned.map(item => item.id));
      const attention = [];
      const recent = [];
      let running = 0;
      let attentionCount = 0;
      let activeCount = 0;
      let done = 0;
      const now = Date.now();
      for (const id of sessions.ids || []) {
        const row = byId[id];
        if (!eligible(id, byId, archived) || isSubagent(row)) continue;
        const flags = flagsFor(id, row, status, sessions);
        if (flags.running) running++;
        else if (flags.pending || flags.unread) attentionCount++;
        else if (flags.background) activeCount++;
        else {
          done++;
          if (!pinnedSet.has(id) && now - (row.updatedAt || 0) <= RECENT_WINDOW_MS) {
            recent.push(Object.assign({ id, row, dir: dirOf(id, row) }, flags));
          }
        }
        if (pinnedSet.has(id) || !(flags.running || flags.pending || flags.unread || flags.background)) continue;
        attention.push(Object.assign({ id, row, dir: dirOf(id, row) }, flags));
      }
      attention.sort((a, b) => (b.row.updatedAt || 0) - (a.row.updatedAt || 0));
      recent.sort((a, b) => (b.row.updatedAt || 0) - (a.row.updatedAt || 0));
      return { pinned, attention, recent, counts: { running, attention: attentionCount, active: activeCount, done } };
    }

    const CSS = [
      '.dsf-panel{display:flex;flex-direction:column;height:100%;overflow-y:auto;box-sizing:border-box;padding:16px 10px 32px;color:var(--dsw-alias-label-primary);}',
      // When the frame's leading seat is mounted (collapsed macOS sidebar),
      // start the panel heading at the frame's clearance so it clears the
      // traffic lights and the leading controls instead of sitting under them.
      '.dsf-header{font-size:15px;font-weight:600;padding:0 8px 12px;padding-left:max(8px,calc(var(--dsh-frame-leading-clearance,0px) - 10px));}',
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
      '.dsf-row:hover .dsf-state-subagent,.dsf-row:hover .dsf-state-jobs,.dsf-row:hover .dsf-state-busy{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 20%,transparent);}',
      '.dsf-row:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px;}',
      '.dsf-ico{flex:0 0 18px;display:flex;align-items:center;justify-content:center;}',
      '.dsf-ico svg{width:14px;height:14px;display:block;}',
      '.dsf-ico-running{color:var(--dsw-alias-state-success-primary);}',
      '.dsf-ico-running svg{animation:dsf-pulse 2s ease-in-out infinite;}',
      '.dsf-ico-pending{color:var(--dsw-alias-state-warn-primary);}',
      '.dsf-ico-unread{color:var(--dsw-alias-brand-primary);}',
      '.dsf-ico-failed{color:var(--dsw-alias-state-error-primary);}',
      '.dsf-ico-done{color:var(--dsw-alias-label-secondary);}',
      '.dsf-ico-active{color:var(--dsw-alias-brand-primary);}',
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
      '.dsf-state-subagent,.dsf-state-jobs,.dsf-state-busy{color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent);}',
      '@media (prefers-reduced-motion: reduce){.dsf-state-running svg{animation:none;}}',
      '.dsf-bg{display:inline-flex;align-items:center;gap:4px;flex:none;color:var(--dsw-alias-brand-primary);}',
      '.dsf-bg-item{display:inline-flex;align-items:center;gap:2px;padding:2px 5px;border-radius:999px;border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent);font-size:10px;line-height:1.4;white-space:nowrap;}',
      '.dsf-bg-item svg{width:10px;height:10px;display:block;flex:none;}',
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
      // Collapsed desktop sidebar: the frame's leading seat holds the reopen
      // button and (to its right) New Session. When both exist, this overlay
      // entry sits right after them. It also widens the frame's published
      // leading clearance by its own width + gap, so the title row that pads
      // by that clearance moves right and never overlaps the third button.
      // The overlay lives in the window-chrome band, where macOS treats the
      // title bar as draggable; opt this button out like the built-in leading
      // controls, or mouse-down starts a window drag instead of a click.
      '.dsf-leading-quick{display:none;position:absolute;top:11px;left:calc(var(--dsh-frame-leading-clearance,160px) - 36px);z-index:1;border-radius:var(--dsw-radius-sm,8px);color:var(--dsw-alias-label-secondary);-webkit-app-region:no-drag;app-region:no-drag;pointer-events:auto;}',
      'body:has([data-shell-leading] button:not([data-sidebar-opener])) .dsf-leading-quick{display:flex;}',
      // The extra clearance applies only while the setting is on and the
      // shortcut is actually rendered; turning it off restores the built-in width.
      'html[data-platform=darwin]:not([data-fullscreen]) body:has([data-shell-leading] button:not([data-sidebar-opener])):has(.dsf-leading-quick) [data-sidebar-collapsed]:has(> [data-shell-leading]){--dsh-frame-leading-clearance:196px;}',
      'html[data-platform=darwin][data-fullscreen] body:has([data-shell-leading] button:not([data-sidebar-opener])):has(.dsf-leading-quick) [data-sidebar-collapsed]:has(> [data-shell-leading]){--dsh-frame-leading-clearance:120px;}',
      'html[data-platform]:not([data-platform=darwin]) body:has([data-shell-leading] button:not([data-sidebar-opener])):has(.dsf-leading-quick) [data-sidebar-collapsed]:has(> [data-shell-leading]){--dsh-frame-leading-clearance:120px;}',
      '.dsf-leading-quick:hover{background:var(--dsw-alias-interactive-bg-hover);}',
      '.dsf-quick-open,.dsf-quick-open:hover{background:var(--dsw-alias-bg-layer-2);}',
      '.dsf-leading-quick.dsf-quick-open,.dsf-leading-quick.dsf-quick-open:hover{background:var(--dsw-alias-interactive-bg-hover);}',
      // Non-modal popover opened by the quick buttons: fixed, anchored under
      // the trigger, above the frame but without any mask, so the current
      // conversation stays visible and interactive behind it.
      '.dsf-popover{position:fixed;z-index:60;display:flex;flex-direction:column;box-sizing:border-box;overflow:hidden;outline:none;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);box-shadow:0 12px 32px color-mix(in srgb,var(--dsw-alias-label-primary) 16%,transparent),0 2px 8px color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent);-webkit-app-region:no-drag;app-region:no-drag;pointer-events:auto;animation:dsf-pop-in .14s var(--dsw-ease-out,ease-out);}',
      '@keyframes dsf-pop-in{from{opacity:0;transform:translateY(-4px);}to{opacity:1;transform:none;}}',
      '@media (prefers-reduced-motion: reduce){.dsf-popover{animation:none;}}',
      '.dsf-popover-head{flex:none;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:11px 8px 9px 14px;border-bottom:1px solid var(--dsw-alias-border-l1);}',
      '.dsf-popover-title{font-size:15px;font-weight:600;color:var(--dsw-alias-label-primary);}',
      '.dsf-popover-close{flex:none;display:flex;align-items:center;justify-content:center;width:26px;height:26px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;}',
      '.dsf-popover-close:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);}',
      '.dsf-popover-close:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;}',
      '.dsf-popover-body{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:10px 8px 14px;scrollbar-width:thin;}',
      '.dsf-popover-body .dsf-section:last-child{margin-bottom:0;}',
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
      '.dsf-spill-active{color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent);}',
      '.dsf-empty{font-size:12px;color:var(--dsw-alias-label-secondary);padding:4px 8px;}',
      '.dsf-tip{position:fixed;z-index:60;max-width:min(420px,calc(100vw - 32px));max-height:35vh;overflow:hidden;padding:8px 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);font-size:12px;line-height:1.5;white-space:normal;pointer-events:none;}',
      '.dsf-tip-status{font-weight:600;}',
      '.dsf-tip-path{color:var(--dsw-alias-label-secondary);margin-top:2px;overflow-wrap:break-word;}',
      '.dsf-tip-body{position:relative;margin-top:4px;}',
      // The excerpt bubble stays pointer-transparent so it never blocks the
      // list rows beneath it. Its title, scroll hint, and update hint stay
      // pinned while the body takes the remaining height and scrolls (wheel
      // events over the hovered title are routed into the body in JS).
      '.dsf-tip-excerpt{max-width:min(680px,calc(100vw - 32px));display:flex;flex-direction:column;box-sizing:border-box;overflow:hidden;}',
      '.dsf-tip-excerpt .dsf-tip-status,.dsf-tip-excerpt .dsf-tip-path,.dsf-tip-excerpt .dsf-tip-note{flex:none;}',
      '.dsf-tip-excerpt .dsf-tip-body{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--dsw-alias-label-secondary) 40%,transparent) transparent;}',
      '.dsf-tip-excerpt .dsf-tip-body::-webkit-scrollbar{width:6px;}',
      '.dsf-tip-excerpt .dsf-tip-body::-webkit-scrollbar-track{background:transparent;}',
      '.dsf-tip-excerpt .dsf-tip-body::-webkit-scrollbar-thumb{border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-secondary) 35%,transparent);}',
      '.dsf-tip-note{font-size:11px;color:var(--dsw-alias-label-secondary);margin-top:2px;}',
      '.dsf-tip-hint{display:flex;flex-wrap:wrap;align-items:center;gap:2px 8px;}',
      '.dsf-tip-scroll{color:var(--dsw-alias-label-secondary);}',
      // position:fixed takes the DocumentPortal placeholder out of flow;
      // display:none alone still inflated the auto-sized popover by a line.
      '.dsf-tip-anchor{position:fixed;top:0;left:0;width:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none;}',
      '.dsf-md{font-size:13px;line-height:1.6;color:var(--dsw-alias-label-primary);}',
      '.dsf-md-p{margin:2px 0;}',
      '.dsf-md-h{font-weight:600;margin:4px 0 2px;}',
      '.dsf-md-li{display:block;margin:2px 0;padding-left:14px;position:relative;}',
      '.dsf-md-dot{position:absolute;left:0;color:var(--dsw-alias-label-secondary);}',
      '.dsf-md-gap{height:4px;}',
      '.dsf-md-pre{margin:4px 0;padding:6px 8px;border-radius:6px;background:color-mix(in srgb,var(--dsw-alias-label-secondary) 10%,transparent);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;white-space:pre-wrap;overflow-wrap:break-word;}',
      '.dsf-md-inline{padding:1px 4px;border-radius:4px;background:color-mix(in srgb,var(--dsw-alias-label-secondary) 14%,transparent);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;overflow-wrap:break-word;}',
      '.dsf-md-tablewrap{overflow-x:auto;max-width:100%;}',
      '.dsf-md-table{border-collapse:collapse;margin:4px 0;font-size:12.5px;max-width:100%;}',
      '.dsf-md-table th,.dsf-md-table td{padding:4px 8px;border:1px solid var(--dsw-alias-border-l1);text-align:left;vertical-align:top;overflow-wrap:break-word;}',
      '.dsf-md-table th{font-weight:600;color:var(--dsw-alias-label-secondary);background:color-mix(in srgb,var(--dsw-alias-label-secondary) 8%,transparent);}',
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
          nodes: [
            h('circle', { cx: 12, cy: 4.8, r: 2.4, fill: 'none', stroke: 'currentColor', strokeWidth: 2 }),
            h('circle', { cx: 5, cy: 19, r: 2.4, fill: 'none', stroke: 'currentColor', strokeWidth: 2 }),
            h('circle', { cx: 19, cy: 19, r: 2.4, fill: 'none', stroke: 'currentColor', strokeWidth: 2 }),
            h('path', { d: 'M12 7.2 V12 M5 16.6 V12 H19 V16.6', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }),
          ],
          terminal: [
            h('rect', { x: 3, y: 4.5, width: 18, height: 15, rx: 2.5, fill: 'none', stroke: 'currentColor', strokeWidth: 2 }),
            h('path', { d: 'M7.5 9.5 L11 12.5 L7.5 15.5 M12.5 15.5 H16.5', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }),
          ],
        };

        /** State key → glyph shape; colors come from the dsf-ico-<state> classes. */
        const ICON_SHAPE = {
          running: 'bolt',
          pending: 'hourglass',
          unread: 'envelope',
          failed: 'triangle',
          done: 'check',
          subagent: 'nodes',
          jobs: 'terminal',
          busy: 'nodes',
        };

        /** Priority: answering > waiting > unread (failed first) > background
         *  work still running after the main reply > done. */
        function statusOf(item, t) {
          if (item.running) return { kind: 'running', label: t('chip.running') };
          if (item.pending) return { kind: 'pending', label: t('chip.pending') };
          if (item.unread) {
            return item.failed
              ? { kind: 'failed', label: t('chip.unread') }
              : { kind: 'unread', label: t('chip.unread') };
          }
          const subagents = item.subagents || 0;
          const jobs = item.jobs || 0;
          if (subagents > 0 && jobs > 0) return { kind: 'busy', label: t('chip.busy') };
          if (subagents > 0) return { kind: 'subagent', label: t('chip.subagent') };
          if (jobs > 0) return { kind: 'jobs', label: t('chip.jobs') };
          return { kind: 'done', label: t('chip.done') };
        }

        /** Exact remaining-work breakdown for titles and accessible labels. */
        function activityDetail(item, t) {
          const parts = [];
          if (item.subagents > 0) parts.push(`${t('chip.subagent')} ${item.subagents}`);
          if (item.jobs > 0) parts.push(`${t('chip.jobs')} ${item.jobs}`);
          return parts.join(' · ');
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
          if (!counts.running && !counts.attention && !counts.active) return null;
          if (props.wide === false) {
            const kind = counts.running ? 'running' : counts.attention ? 'pending' : 'active';
            const icon = counts.running ? 'bolt' : counts.attention ? 'hourglass' : 'nodes';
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
              pill('active', 'nodes', counts.active, t('activity.running')),
              pill('done', 'check', counts.done, t('chip.done')),
            ),
          );
        }

        /** One Session row: state capsule, title, work directory.
         *  Unread capsules are buttons marking the Session read in place
         *  (no navigation); the rest of the row still opens the Session.
         *  `ago` renders a coarse "how long ago" label ahead of the capsule. */
        function SessionRow({ item, t, onOpen, rowProps, ago, titleProps, pathProps }) {
          const st = statusOf(item, t);
          const detail = activityDetail(item, t);
          const activityKind = st.kind === 'subagent' || st.kind === 'jobs' || st.kind === 'busy';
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
            'aria-label': activityKind && detail ? detail : st.label,
            ...(activityKind && detail ? { title: detail } : {}),
          };
          const capsule = h(markable ? 'button' : 'span', capsuleProps,
            h('svg', { viewBox: '0 0 24 24', width: 10, height: 10, 'aria-hidden': true, focusable: false },
              ICONS[ICON_SHAPE[st.kind]]),
            h('span', null, st.label),
          );
          // While the main state stays answering / waiting / unread, keep it
          // primary and add compact remaining-work counts beside it.
          const compactBg = !activityKind && detail !== ''
            ? h('span', { className: 'dsf-bg', role: 'img', 'aria-label': detail, title: detail },
              item.subagents > 0
                ? h('span', { className: 'dsf-bg-item' },
                  h('svg', { viewBox: '0 0 24 24', width: 10, height: 10, 'aria-hidden': true, focusable: false }, ICONS.nodes),
                  h('span', null, item.subagents > 99 ? '99+' : String(item.subagents)))
                : null,
              item.jobs > 0
                ? h('span', { className: 'dsf-bg-item' },
                  h('svg', { viewBox: '0 0 24 24', width: 10, height: 10, 'aria-hidden': true, focusable: false }, ICONS.terminal),
                  h('span', null, item.jobs > 99 ? '99+' : String(item.jobs)))
                : null,
            )
            : null;
          return h('div', { className: 'dsf-row', ...(rowProps || {}) },
            ago ? h('span', { className: 'dsf-ago' }, ago) : null,
            capsule,
            compactBg,
            h('button', {
              type: 'button', className: 'dsf-row-main',
              onClick: () => onOpen(item.id),
            },
              h('span', { className: 'dsf-title', ...(titleProps || {}) }, item.row.displayTitle),
              dir ? h('span', { className: 'dsf-path', ...(pathProps || {}) }, shortDir) : null,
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

        /** The focus shortcut itself, shared by the sidebar row and the
         *  collapsed-sidebar top bar so both look and behave identically.
         *  Both are popover triggers: clicking never switches the main view. */
        function QuickButton({ t, flagged, className, popoverKey }) {
          const popover = React.useSyncExternalStore(subscribePopover, getPopoverState, getPopoverState);
          const expanded = Boolean(popover !== null && popover.key === popoverKey);
          return h('button', {
            type: 'button',
            className: (className ? `dsf-quick ${className}` : 'dsf-quick') + (expanded ? ' dsf-quick-open' : ''),
            'aria-label': t('panel.label'), 'data-tip': t('panel.label'),
            'aria-haspopup': 'dialog', 'aria-expanded': expanded ? 'true' : 'false',
            'aria-controls': POPOVER_ID, 'data-dsf-popover-trigger': popoverKey,
            onClick: (event) => togglePopover(popoverKey, event.currentTarget),
          },
            h('svg', { viewBox: '0 0 36 36', width: 14, height: 14, 'aria-hidden': true, focusable: false },
              h('rect', { x: 6, y: 8.2, width: 15, height: 3.4, rx: 1.7, fill: '#77809B' }),
              h('rect', { x: 6, y: 16.3, width: 15, height: 3.4, rx: 1.7, fill: '#77809B' }),
              h('rect', { x: 6, y: 24.4, width: 15, height: 3.4, rx: 1.7, fill: '#77809B' }),
              h('circle', { cx: 27, cy: 18, r: 4.5, fill: '#E0A33E' })),
            flagged > 0 ? h('span', { className: 'dsf-quick-badge' }, flagged > 99 ? '99+' : String(flagged)) : null,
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
          const flagged = counts.running + counts.attention + counts.active;
          return h(React.Fragment, null,
            children,
            h(QuickButton, {
              t, flagged, popoverKey: 'sidebar',
            }),
          );
        }

        /**
         * Shortcut shown right of the top New Session button when the desktop
         * sidebar is collapsed: the sidebar row itself is hidden then, so the
         * button lives in the frame's additive overlay layer. CSS reveals it
         * only while the frame's leading seat actually shows New Session,
         * places it exactly one 8px gap after those controls, and widens the
         * frame's leading clearance so title rows clear the extra button.
         */
        function FocusLeadingQuickButton({ useWorkspaces, useSessions, useSessionStatus }) {
          const t = ctx.locale.bind(NS);
          const shown = React.useSyncExternalStore(subscribePref, getPref, getPref);
          const workspaces = useWorkspaces(snapshot => snapshot);
          const sessions = useSessions(snapshot => snapshot);
          const status = useSessionStatus(snapshot => snapshot);
          if (!shown) return null;
          const counts = computeFocus(workspaces, sessions, status).counts;
          const flagged = counts.running + counts.attention + counts.active;
          return h(QuickButton, {
            t, flagged, className: 'dsf-leading-quick', popoverKey: 'leading',
          });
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

        /**
         * State, derived lists and hover-preview behavior shared by the
         * main-column panel and the quick-button popover.
         */
        function useFocusList(props) {
          const t = props.t || ((key) => key);
          const [tip, setTip] = React.useState(null);
          const tipTimer = React.useRef(0);
          const tipBodyRef = React.useRef(null);
          const [overflowing, setOverflowing] = React.useState(false);
          const Portal = typeof props.useDocumentPortal === 'function' ? props.useDocumentPortal() : null;
          const clearTipTimer = () => {
            if (tipTimer.current) window.clearTimeout(tipTimer.current);
            tipTimer.current = 0;
          };
          // Each newly shown preview starts at the top of the answer and
          // measures whether the body overflows, so the footer can offer
          // scrolling only when there is more to read.
          React.useEffect(() => {
            const el = tipBodyRef.current;
            if (!tip || tip.mode !== 'excerpt' || !el) {
              setOverflowing(false);
              return undefined;
            }
            el.scrollTop = 0;
            const check = () => setOverflowing(el.scrollHeight > el.clientHeight + 1);
            check();
            if (typeof ResizeObserver === 'function') {
              const observer = new ResizeObserver(check);
              observer.observe(el);
              return () => observer.disconnect();
            }
            return undefined;
          }, [tip]);
          // The bubble is pointer-transparent (clicks and hover go to the list
          // underneath), so wheel scrolling over the hovered title is routed
          // into the preview body here. Leaving the title closes the bubble,
          // after which the wheel scrolls the list as usual.
          React.useEffect(() => {
            if (!tip || tip.mode !== 'excerpt') return undefined;
            const onWheel = (event) => {
              if (event.ctrlKey) return;
              const el = tipBodyRef.current;
              if (!el || el.scrollHeight <= el.clientHeight + 1) return;
              const { clientX: x, clientY: y } = event;
              if (x < tip.left || x > tip.right || y < tip.top || y > tip.bottom) return;
              let delta = event.deltaY;
              if (event.deltaMode === 1) delta *= 16;
              else if (event.deltaMode === 2) delta *= el.clientHeight;
              if (!delta) return;
              event.preventDefault();
              el.scrollTop += delta;
            };
            window.addEventListener('wheel', onWheel, { passive: false, capture: true });
            return () => window.removeEventListener('wheel', onWheel, { capture: true });
          }, [tip]);
          const showTip = (mode, payload, rect) => {
            clearTipTimer();
            setTip(Object.assign({
              mode, top: rect.top, bottom: rect.bottom, right: rect.right,
            }, payload));
          };
          const hideTip = () => {
            clearTipTimer();
            setTip(null);
          };
          const rowProps = (dir, label) => ({
            onFocus: (event) => showTip('status', { dir, label }, event.currentTarget.getBoundingClientRect()),
            onBlur: hideTip,
          });
          // The status/full-path bubble belongs to the path text only; the row
          // container must not open it, or title hover would flash it first.
          const pathProps = (dir, label) => ({
            onMouseEnter: (event) => {
              if (dir) showTip('status', { dir, label }, event.currentTarget.getBoundingClientRect());
            },
            onMouseLeave: hideTip,
          });
          // Title hover previews the projected latest-output excerpt after a
          // short delay; path and row keep the status/full-path bubble.
          const titleProps = (sessionsSnapshot) => (item) => ({
            onMouseEnter: (event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              clearTipTimer();
              tipTimer.current = window.setTimeout(() => {
                const shot = sessionsSnapshot.projectionsBySession?.[item.id];
                const excerpt = shot && shot.values && shot.values['sessionFocus.excerpt'];
                setTip({
                  mode: 'excerpt',
                  title: item.row.displayTitle,
                  text: (excerpt && excerpt.text) || '',
                  clipped: Boolean(excerpt && excerpt.clipped),
                  top: rect.top, bottom: rect.bottom, right: rect.right, left: rect.left,
                });
              }, 250);
            },
            // Leaving the title closes the preview immediately so rows
            // beneath the bubble are reachable without waiting.
            onMouseLeave: hideTip,
          });
          const workspaces = props.useWorkspaces(snapshot => snapshot);
          const sessions = props.useSessions(snapshot => snapshot);
          const status = props.useSessionStatus(snapshot => snapshot);
          const { pinned, attention, recent } = computeFocus(workspaces, sessions, status);
          const loading = workspaces.state === 'loading' || workspaces.phase === 'pending';
          const busyText = loading ? t('state.loading') : '';
          const titlePropsFor = titleProps(sessions);
          const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
          const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
          const tipGap = 6;
          let tipStyle = null;
          if (tip !== null) {
            if (tip.mode === 'excerpt') {
              // Use the roomier side of the title; the body scrolls inside the
              // available height instead of being cut off by a fixed line cap.
              // Left-aligned with the title text: the bubble grows rightwards
              // and never covers the sidebar entry it belongs to.
              const margin = 12;
              const spaceAbove = Math.max(0, tip.top - tipGap - margin);
              const spaceBelow = Math.max(0, vh - tip.bottom - tipGap - margin);
              const above = spaceAbove >= spaceBelow;
              const room = Math.max(96, Math.min(Math.max(spaceAbove, spaceBelow), 620));
              const left = Math.max(16, Math.min(tip.left, vw - 200));
              const maxWidth = Math.max(160, Math.min(680, vw - left - 16));
              tipStyle = above
                ? { left, maxWidth, bottom: vh - tip.top + tipGap, maxHeight: room }
                : { left, maxWidth, top: tip.bottom + tipGap, maxHeight: room };
            } else {
              // The path bubble stays right-anchored at the path's right edge.
              const above = tip.top > 120;
              const right = Math.max(16, vw - tip.right);
              tipStyle = above
                ? { right, bottom: vh - tip.top + tipGap }
                : { right, top: tip.bottom + tipGap };
            }
          }
          return {
            t, workspaces, pinned, attention, recent, busyText,
            rowProps, pathProps, titlePropsFor,
            tip, Portal, tipStyle, tipBodyRef, overflowing,
          };
        }

        /** Sections of the list; no hooks, reused inside both surfaces. */
        function renderFocusRows(model, onOpen) {
          const { t, workspaces, pinned, attention, recent, busyText, rowProps, pathProps, titlePropsFor } = model;
          if (workspaces.state === 'error') {
            return h('div', { className: 'dsf-empty' }, t('state.error'));
          }
          return h(React.Fragment, null,
            h(Section, {
              title: t('section.pinned'), count: pinned.length,
              text: pinned.length === 0 && busyText !== '' ? busyText : t('empty.pinned'),
            },
              pinned.map(item => h(SessionRow, { key: item.id, item, t, onOpen, titleProps: titlePropsFor(item), rowProps: rowProps(item.dir, statusOf(item, t).label), pathProps: pathProps(item.dir, statusOf(item, t).label) })),
            ),
            h(Section, {
              title: t('section.attention'), count: attention.length,
              text: attention.length === 0 && busyText !== '' ? busyText : t('empty.attention'),
            },
              attention.map(item => h(SessionRow, { key: item.id, item, t, onOpen, titleProps: titlePropsFor(item), rowProps: rowProps(item.dir, statusOf(item, t).label), pathProps: pathProps(item.dir, statusOf(item, t).label) })),
            ),
            recent.length > 0 ? h(Section, {
              title: t('section.recent'), count: recent.length, emptyText: '',
            },
              recent.map(item => h(SessionRow, {
                key: item.id, item, t, onOpen,
                ago: agoLabel(Date.now() - (item.row.updatedAt || 0), t),
                titleProps: titlePropsFor(item),
                rowProps: rowProps(item.dir, statusOf(item, t).label),
                pathProps: pathProps(item.dir, statusOf(item, t).label),
              })),
            ) : null,
          );
        }

        /**
         * Hover-preview bubble, rendered through the document portal. Callers
         * place it as a sibling of their surface, never inside the auto-sized
         * popover body: the portal's placeholder node would otherwise add a
         * blank line to the popover whenever a preview is shown.
         */
        function renderFocusTip(model) {
          const { t, tip, Portal, tipStyle, tipBodyRef, overflowing } = model;
          if (tip === null || Portal === null || tipStyle === null) return null;
          return h('div', { className: 'dsf-tip-anchor' }, h(Portal, null, h('div', {
            className: tip.mode === 'excerpt' ? 'dsf-tip dsf-tip-excerpt' : 'dsf-tip',
            role: 'tooltip',
            // The excerpt is left-anchored; the status/path bubble is right-anchored.
            style: tipStyle,
          }, tip.mode === 'excerpt' ? h(React.Fragment, null,
            h('div', { className: 'dsf-tip-status' }, tip.title),
            tip.clipped ? h('div', { className: 'dsf-tip-note' }, t('excerpt.clipped')) : null,
            h('div', { ref: tipBodyRef, className: 'dsf-tip-body dsf-md' },
              tip.text ? markdownNodes(tip.text) : t('excerpt.empty')),
            h('div', { className: 'dsf-tip-path dsf-tip-hint' },
              overflowing ? h('span', { className: 'dsf-tip-scroll' }, t('excerpt.scroll')) : null,
              h('span', null, t('excerpt.hint')),
            ),
          ) : h(React.Fragment, null,
            tip.label ? h('div', { className: 'dsf-tip-status' }, tip.label) : null,
            tip.dir ? h('div', { className: 'dsf-tip-path' }, tip.dir) : null,
          ))));
        }

        /** Full main-column panel opened from the sidebar navigation entry. */
        function FocusPanel(props) {
          const t = props.t || ctx.locale.bind(NS);
          const model = useFocusList(Object.assign({}, props, { t }));
          return h('div', { className: 'dsf-panel' },
            h('div', { className: 'dsf-header' }, t('panel.label')),
            renderFocusRows(model, openSession),
            renderFocusTip(model),
          );
        }

        /**
         * Non-modal popover opened by the quick shortcut buttons. It is a
         * frame-wide overlay surface, not a main-panel navigation: opening,
         * closing, marking read, or hovering never changes the active view.
         * Only choosing a row opens that Session and dismisses the popover.
         */
        function FocusPopover(props) {
          const t = ctx.locale.bind(NS);
          const state = React.useSyncExternalStore(subscribePopover, getPopoverState, getPopoverState);
          const shown = React.useSyncExternalStore(subscribePref, getPref, getPref);
          const rootRef = React.useRef(null);
          const [, setViewportTick] = React.useState(0);
          const model = useFocusList(Object.assign({}, props, { t }));
          React.useEffect(() => {
            if (!shown) closePopover();
          }, [shown]);
          React.useEffect(() => {
            if (state === null) return undefined;
            const resync = () => {
              const trigger = state.trigger;
              if (!trigger || !trigger.isConnected || trigger.getClientRects().length === 0) {
                closePopover();
                return;
              }
              setViewportTick(tick => (tick + 1) % 100000);
            };
            const onPointerDown = (event) => {
              const target = event.target;
              if (!(target instanceof Node)) {
                closePopover();
                return;
              }
              if (rootRef.current !== null && rootRef.current.contains(target)) return;
              if (target instanceof Element && target.closest('[data-dsf-popover-trigger]') !== null) return;
              closePopover();
            };
            const onKeyDown = (event) => {
              if (event.key !== 'Escape') return;
              event.preventDefault();
              event.stopPropagation();
              const trigger = state.trigger;
              closePopover();
              if (trigger && trigger.isConnected && typeof trigger.focus === 'function') {
                try {
                  trigger.focus({ preventScroll: true });
                } catch { /* focus is best-effort */ }
              }
            };
            document.addEventListener('pointerdown', onPointerDown, true);
            document.addEventListener('keydown', onKeyDown, true);
            window.addEventListener('resize', resync);
            let observer = null;
            if (typeof MutationObserver === 'function') {
              observer = new MutationObserver(() => closePopover());
              const frame = state.trigger && typeof state.trigger.closest === 'function'
                ? state.trigger.closest('[data-sidebar-collapsed], [data-sidebar-drawer]')
                : null;
              if (frame !== null) {
                observer.observe(frame, {
                  attributes: true,
                  attributeFilter: ['data-sidebar-collapsed', 'data-sidebar-drawer'],
                });
              }
              observer.observe(document.documentElement, {
                attributes: true,
                attributeFilter: ['data-fullscreen'],
              });
            }
            return () => {
              document.removeEventListener('pointerdown', onPointerDown, true);
              document.removeEventListener('keydown', onKeyDown, true);
              window.removeEventListener('resize', resync);
              if (observer !== null) observer.disconnect();
            };
          }, [state]);
          React.useEffect(() => {
            if (state !== null && rootRef.current !== null) {
              try {
                rootRef.current.focus({ preventScroll: true });
              } catch { /* focus is best-effort */ }
            }
          }, [state]);
          if (state === null || !shown) return null;
          const trigger = state.trigger;
          if (!trigger || !trigger.isConnected || trigger.getClientRects().length === 0) return null;
          const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
          const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
          const rect = trigger.getBoundingClientRect();
          const width = Math.max(260, Math.min(480, vw - 24));
          const left = Math.max(12, Math.min(rect.left, vw - width - 12));
          const top = Math.round(rect.bottom + 8);
          const maxHeight = Math.min(620, Math.max(200, vh - top - 12));
          return h(React.Fragment, null,
            h('div', {
              ref: rootRef, id: POPOVER_ID, className: 'dsf-popover', role: 'dialog',
              'aria-modal': 'false', 'aria-label': t('panel.label'), tabIndex: -1,
              style: { left, top, width, maxHeight },
            },
              h('div', { className: 'dsf-popover-head' },
                h('div', { className: 'dsf-popover-title' }, t('panel.label')),
                h('button', {
                  type: 'button', className: 'dsf-popover-close',
                  'aria-label': t('popover.close'), title: t('popover.close'),
                  onClick: closePopover,
                },
                  h('svg', { viewBox: '0 0 16 16', width: 12, height: 12, 'aria-hidden': true, focusable: false },
                    h('path', { d: 'M4 4l8 8M12 4l-8 8', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' })),
                ),
              ),
              h('div', { className: 'dsf-popover-body' },
                renderFocusRows(model, (sessionId) => {
                  openSession(sessionId);
                  closePopover();
                }),
              ),
            ),
            renderFocusTip(model),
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

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay', id: 'session-focus.leading-shortcut', order: 50,
        }, FocusLeadingQuickButton));

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay', id: 'session-focus.popover', order: 60,
        }, FocusPopover));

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
