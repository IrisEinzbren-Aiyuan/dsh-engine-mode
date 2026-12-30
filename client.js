window.__ModuleLoader__.load({
  id: 'dsh-engine-mode',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const useState = React.useState;
    const useEffect = React.useEffect;
    const useRef = React.useRef;

    const PANEL_ID = 'dsh-engine-mode';
    const API_BASE = '/engine-mode-console/api';

    const CSS = [
      '.em-page{display:flex;width:100%;height:100%;min-width:0;min-height:0;overflow:auto;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base);font-size:14px;line-height:1.6;box-sizing:border-box}',
      '.em-wrap{width:100%;max-width:calc(920px + 2 * clamp(24px,4vw,48px));margin:0 auto;padding:28px clamp(24px,4vw,48px) 48px;box-sizing:border-box}',
      '@media (max-width:767px){.em-wrap{padding-left:20px;padding-right:20px}}',
      '.em-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:20px}',
      '.em-title{display:flex;align-items:center;gap:8px;margin:0;font-size:20px;line-height:28px;font-weight:500}',
      '.em-sub{margin:4px 0 0;color:var(--dsw-alias-label-secondary);font-size:13px}',
      '.em-center{display:flex;align-items:center;justify-content:center;gap:10px;min-height:240px;color:var(--dsw-alias-label-secondary)}',
      '.em-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:32px;padding:0 12px;border-radius:var(--dsw-radius-md,8px);border:0.5px solid var(--dsw-alias-border-l3);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;cursor:pointer;white-space:nowrap;box-sizing:border-box}',
      '.em-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}',
      '.em-btn:disabled{opacity:.5;cursor:default}',
      '.em-btn-primary{background:var(--dsw-alias-state-business-primary);color:var(--dsw-alias-label-primary-foreground);border-color:transparent}',
      '.em-btn-primary:hover:not(:disabled){background:var(--dsw-alias-state-business-primary);filter:brightness(1.06)}',
      '.em-tabs{display:flex;gap:4px;border-bottom:0.5px solid var(--dsw-alias-border-l2);margin-bottom:20px}',
      '.em-tab{position:relative;padding:8px 12px;border:none;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:14px;cursor:pointer;border-radius:8px 8px 0 0}',
      '.em-tab:hover{background:var(--dsw-alias-interactive-bg-hover)}',
      '.em-tab[data-active="true"]{color:var(--dsw-alias-label-primary);font-weight:500}',
      '.em-tab[data-active="true"]::after{content:"";position:absolute;left:10px;right:10px;bottom:-1px;height:2px;border-radius:2px;background:var(--dsw-alias-state-business-primary)}',
      '.em-card{border:0.5px solid var(--dsw-alias-border-l2);border-radius:12px;padding:16px;background:var(--dsw-alias-bg-layer-1,transparent);margin-bottom:16px;box-sizing:border-box}',
      '.em-card h2{margin:0 0 4px;font-size:15px;font-weight:500;line-height:22px}',
      '.em-desc{margin:0 0 12px;color:var(--dsw-alias-label-secondary);font-size:13px}',
      '.em-field{display:flex;flex-direction:column;gap:4px;margin-bottom:12px;min-width:0}',
      '.em-label{font-size:13px;font-weight:500;color:var(--dsw-alias-label-primary)}',
      '.em-help{font-size:12px;color:var(--dsw-alias-label-tertiary)}',
      '.em-meta-line{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:13px;color:var(--dsw-alias-label-secondary)}',
      '.em-input,.em-textarea,.em-select{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:var(--dsw-radius-md,8px);border:0.5px solid var(--dsw-alias-border-l3);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;outline:none}',
      '.em-textarea{min-height:120px;resize:vertical;font-family:inherit;line-height:1.6}',
      '.em-input:focus,.em-textarea:focus,.em-select:focus{border-color:var(--dsw-alias-state-business-primary)}',
      '.em-row{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end}',
      '.em-row>.em-field{flex:1 1 220px;margin-bottom:0}',
      '.em-switch-row{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;cursor:pointer}',
      '.em-switch{appearance:none;-webkit-appearance:none;flex:none;width:38px;height:22px;margin:2px 0 0;border-radius:999px;background:var(--dsw-alias-border-l3);position:relative;cursor:pointer;border:none;transition:background .15s}',
      '.em-switch::after{content:"";position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .15s;box-shadow:0 1px 2px rgba(0,0,0,.2)}',
      '.em-switch:checked{background:var(--dsw-alias-state-business-primary)}',
      '.em-switch:checked::after{transform:translateX(16px)}',
      '.em-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px}',
      '.em-alert{border-radius:8px;padding:8px 12px;margin-bottom:14px;font-size:13px;word-break:break-word}',
      '.em-alert-error{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 12%,transparent);color:var(--dsw-alias-state-error-primary)}',
      '.em-alert-ok{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 12%,transparent);color:var(--dsw-alias-state-success-primary)}',
      '.em-list{display:flex;flex-direction:column;gap:10px}',
      '.em-list-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px}',
      '.em-count{font-size:12px;color:var(--dsw-alias-label-tertiary)}',
      '.em-item{display:flex;gap:12px;align-items:flex-start;justify-content:space-between;border:0.5px solid var(--dsw-alias-border-l2);border-radius:10px;padding:12px 14px;box-sizing:border-box}',
      '.em-item-main{min-width:0;flex:1 1 auto}',
      '.em-item-title{display:flex;align-items:center;flex-wrap:wrap;gap:8px;font-weight:500;word-break:break-word}',
      '.em-badge{display:inline-flex;align-items:center;font-size:11px;line-height:18px;padding:0 7px;border-radius:999px;background:var(--dsw-alias-bg-layer-3);color:var(--dsw-alias-label-secondary);white-space:nowrap}',
      '.em-meta{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:4px;font-size:12px;color:var(--dsw-alias-label-tertiary)}',
      '.em-empty{border:0.5px dashed var(--dsw-alias-border-l3);border-radius:10px;padding:20px;text-align:center;color:var(--dsw-alias-label-tertiary);font-size:13px}',
      '.em-spinner{display:inline-block;width:14px;height:14px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:em-spin .8s linear infinite;flex:none}',
      '@keyframes em-spin{to{transform:rotate(360deg)}}',
      '@media (max-width:620px){.em-item{flex-direction:column}}',
    ].join('\n');

    async function apiRequest(path, options) {
      const init = {
        method: (options && options.method) || 'GET',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      };
      if (options && options.body !== undefined) {
        init.headers['Content-Type'] = 'application/json';
        init.body = JSON.stringify(options.body);
      }
      let response;
      try { response = await fetch(API_BASE + path, init); }
      catch (error) { throw new Error('无法连接本机插件服务：' + (error && error.message ? error.message : String(error))); }
      let data = null;
      try { data = await response.json(); } catch (error) { data = null; }
      if (!response.ok || !data || data.ok !== true) {
        throw new Error((data && data.error) || ('请求失败（HTTP ' + response.status + '）'));
      }
      return data;
    }

    function formatTime(iso) {
      if (!iso) return '—';
      try {
        const date = new Date(iso);
        if (Number.isNaN(date.getTime())) return '—';
        return date.toLocaleString('zh-CN', { hour12: false });
      } catch (error) { return '—'; }
    }

    function formatSize(bytes) {
      if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return '—';
      if (bytes < 1024) return bytes + ' B';
      if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
      return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    }

    function Spinner() {
      return h('span', { className: 'em-spinner', 'aria-hidden': true });
    }

    function EngineModeIcon(props) {
      const size = (props && props.size) || 18;
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
      },
        h('circle', { cx: 12, cy: 12, r: 8.5, strokeDasharray: '2.2 3.8' }),
        h('circle', { cx: 12, cy: 12, r: 4.2 }),
        h('path', { d: 'M12 12l5.8-5.8' }),
        h('circle', { cx: 12, cy: 12, r: 1.25, fill: 'currentColor', stroke: 'none' })
      );
    }

    function TemplateFolderList(props) {
      const items = props.items || [];
      if (!items.length) {
        return h('div', { className: 'em-empty' }, props.folder
          ? '该文件夹内暂未发现文档模板（.docx / .dotx / .doc / .pdf）。请确认路径正确并放入模板文件。'
          : '尚未指定模板文件夹。请在上方填写模板文件夹的绝对路径并保存。');
      }
      return h('div', { className: 'em-list' }, items.map(function (item, index) {
        const meta = [];
        if (item.ext) meta.push(item.ext.toUpperCase());
        meta.push('大小 ' + formatSize(item.size));
        meta.push('修改 ' + formatTime(item.modifiedAt));
        return h('div', { key: item.path || index, className: 'em-item' },
          h('div', { className: 'em-item-main' },
            h('div', { className: 'em-item-title' }, h('span', null, item.name)),
            h('div', { className: 'em-meta' }, meta.map(function (text, i) { return h('span', { key: i }, text); }))
          )
        );
      }));
    }

    function EngineModePage(props) {
      const ctx = props.ctx;
      const [data, setData] = useState(null);
      const [config, setConfig] = useState(null);
      const [loading, setLoading] = useState(true);
      const [loadError, setLoadError] = useState('');
      const [tab, setTab] = useState('config');
      const [busy, setBusy] = useState('');
      const [notice, setNotice] = useState('');
      const [error, setError] = useState('');
      const [version, setVersion] = useState('');
      const [updateInfo, setUpdateInfo] = useState(null);
      const [updateBusy, setUpdateBusy] = useState('');
      const [logText, setLogText] = useState('');
      const [logBusy, setLogBusy] = useState('');
      const alive = useRef(true);

      useEffect(function () {
        alive.current = true;
        return function () { alive.current = false; };
      }, []);

      async function refresh(showLoader) {
        if (showLoader) setLoading(true);
        setLoadError('');
        try {
          const res = await apiRequest('/state');
          if (!alive.current) return;
          setData({ templates: res.templates || [], logFile: res.logFile || '' });
          if (typeof res.version === 'string') setVersion(res.version);
          setConfig(res.config);
        } catch (err) {
          if (!alive.current) return;
          setLoadError(String(err && err.message ? err.message : err));
        } finally {
          if (alive.current && showLoader) setLoading(false);
        }
      }

      useEffect(function () {
        (async function () {
          await refresh(true);
          await refreshUpdate(false);
        })();
      }, []);

      function clearMessages() { setError(''); setNotice(''); }

      async function saveConfig() {
        clearMessages();
        setBusy('config');
        try {
          const payload = {
            intentGuard: !!(config && config.intentGuard),
            reviewLoop: !!(config && config.reviewLoop),
            reviewStrictness: Number(config && config.reviewStrictness) || 2,
            customInstructions: (config && config.customInstructions) || '',
            templateFolder: (config && config.templateFolder) || '',
            autoUpdate: !!(config && config.autoUpdate),
            logEnabled: !!(config && config.logEnabled),
            logLevel: (config && config.logLevel) || 'info',
            logConsole: !!(config && config.logConsole),
          };
          const res = await apiRequest('/config', { method: 'POST', body: payload });
          if (!alive.current) return;
          setConfig(res.config);
          setNotice('配置已保存，对新建或重启后的工程模式会话生效。');
          await refresh(false);
        } catch (err) {
          if (alive.current) setError(String(err && err.message ? err.message : err));
        } finally {
          if (alive.current) setBusy('');
        }
      }

      async function refreshUpdate(force) {
        setUpdateBusy('check');
        try {
          const res = await apiRequest('/update' + (force ? '?force=1' : ''));
          if (!alive.current) return;
          setUpdateInfo(res);
          if (res && res.autoUpdate && res.updateAvailable) void downloadUpdate();
        } catch (err) {
          if (alive.current) setUpdateInfo({ error: String(err && err.message ? err.message : err), current: version });
        } finally {
          if (alive.current) setUpdateBusy('');
        }
      }

      async function downloadUpdate() {
        clearMessages();
        setUpdateBusy('download');
        try {
          const res = await apiRequest('/update/download', { method: 'POST', body: {} });
          if (!alive.current) return;
          if (res && res.message) setNotice(res.message);
          const status = await apiRequest('/update');
          if (alive.current) setUpdateInfo(status);
        } catch (err) {
          if (alive.current) setError(String(err && err.message ? err.message : err));
        } finally {
          if (alive.current) setUpdateBusy('');
        }
      }

      function goBack() {
        try {
          if (ctx && ctx.layout && typeof ctx.layout.selectPanel === 'function') ctx.layout.selectPanel(null);
        } catch (err) { /* the sidebar still offers other entries */ }
      }

      if (loading && !config) {
        return h('div', { className: 'em-page' },
          h('style', null, CSS),
          h('div', { className: 'em-center' }, h(Spinner), h('span', null, '正在读取工程模式配置…'))
        );
      }

      if (loadError && !config) {
        return h('div', { className: 'em-page' },
          h('style', null, CSS),
          h('div', { className: 'em-wrap' },
            h('div', { className: 'em-head' },
              h('div', null, h('h1', { className: 'em-title' }, h(EngineModeIcon, { size: 20 }), '工程模式 · 控制台')),
              h('button', { type: 'button', className: 'em-btn', onClick: goBack }, '返回会话')
            ),
            h('div', { className: 'em-alert em-alert-error' }, '读取配置失败：' + loadError),
            h('button', { type: 'button', className: 'em-btn em-btn-primary', onClick: function () { refresh(true); } }, '重试')
          )
        );
      }

      const templates = (data && data.templates) || [];
      const configValue = config || { intentGuard: true, reviewLoop: false, reviewStrictness: 2, customInstructions: '', templateFolder: '', autoUpdate: false, logEnabled: true, logLevel: 'info', logConsole: false };

      const UPDATE_TYPE_LABEL = { major: '大更新', minor: '中更新', patch: '小更新' };
      function renderUpdateCard() {
        const info = updateInfo || {};
        const currentVersion = info.current || version || '';
        const latest = info.latest || '';
        const typeLabel = info.changeType && UPDATE_TYPE_LABEL[info.changeType] ? '（' + UPDATE_TYPE_LABEL[info.changeType] + '）' : '';
        let statusText = '点击“检查更新”以获取最新版本信息。';
        if (info.error) statusText = '检查失败：' + info.error;
        else if (updateBusy === 'check') statusText = '正在检查更新…';
        else if (updateBusy === 'download') statusText = '正在下载并安装更新…';
        else if (info.updateAvailable) statusText = '发现新版本 v' + latest + typeLabel + '，可安装（安装后重启/重载 DSH 生效）。';
        else if (latest) statusText = '已是最新版本。';
        return h('div', { className: 'em-card' },
          h('h2', null, '版本与更新'),
          h('p', { className: 'em-desc' }, '从 GitHub 仓库 IrisEinzbren-Aiyuan/dsh-engine-mode 获取最新发布并安装：下载发布包 → 覆盖安装到插件目录 → 自动删除安装包与旧包；安装后重启/重载 DSH 生效。'),
          h('div', { className: 'em-meta-line' },
            h('span', null, '当前版本 ', h('strong', null, currentVersion ? 'v' + currentVersion : '未知')),
            latest ? h('span', null, '最新版本 ', h('strong', null, 'v' + latest)) : null
          ),
          h('div', { className: 'em-help', style: { marginTop: '6px' } }, statusText),
          info.htmlUrl ? h('div', { className: 'em-help', style: { marginTop: '2px' } }, h('a', { href: info.htmlUrl, target: '_blank', rel: 'noopener noreferrer' }, '打开发布页面')) : null,
          h('div', { className: 'em-actions', style: { marginTop: '12px' } },
            h('button', { type: 'button', className: 'em-btn', disabled: updateBusy !== '', onClick: function () { refreshUpdate(true); } },
              updateBusy === 'check' ? h(Spinner) : null, updateBusy === 'check' ? '检查中…' : '检查更新'
            ),
            info.updateAvailable ? h('button', { type: 'button', className: 'em-btn em-btn-primary', disabled: updateBusy !== '', onClick: downloadUpdate },
              updateBusy === 'download' ? h(Spinner) : null, updateBusy === 'download' ? '安装中…' : '安装更新'
            ) : null
          )
        );
      }

      function switchRow(id, label, help, checked, apply) {
        return h('label', { className: 'em-switch-row', htmlFor: id, style: { marginTop: '14px' } },
          h('span', null,
            h('span', { className: 'em-label', style: { display: 'block' } }, label),
            h('span', { className: 'em-help' }, help)
          ),
          h('input', {
            id: id, type: 'checkbox', role: 'switch', className: 'em-switch',
            checked: !!checked,
            onChange: function (event) { apply(event.target.checked); },
          })
        );
      }

      function loadLogs() {
        setLogBusy('load');
        apiRequest('/logs?lines=300').then(function (res) {
          if (!alive.current) return;
          setLogText((res && res.content) || '（暂无日志）');
        }).catch(function (err) {
          if (alive.current) setLogText('读取日志失败：' + String(err && err.message ? err.message : err));
        }).finally(function () {
          if (alive.current) setLogBusy('');
        });
      }

      function renderLogCard() {
        const logFile = (data && data.logFile) || '';
        return h('div', { className: 'em-card' },
          h('h2', null, '调试日志'),
          h('p', { className: 'em-desc' }, '把插件运行日志写入本机日志文件，便于排查问题；按大小滚动保留，写日志绝不影响插件运行。'),
          switchRow('em-log-enabled', '记录运行日志', '关闭后不再写入日志文件（保存或重启后生效）。', configValue.logEnabled, function (v) { setConfig(function (c) { return Object.assign({}, c, { logEnabled: v }); }); }),
          switchRow('em-log-console', '同时输出到控制台', '额外把日志写到进程 stderr，便于实时观察。', configValue.logConsole, function (v) { setConfig(function (c) { return Object.assign({}, c, { logConsole: v }); }); }),
          h('div', { className: 'em-field', style: { marginTop: '14px' } },
            h('label', { className: 'em-label', htmlFor: 'em-log-level' }, '日志级别'),
            h('select', {
              id: 'em-log-level',
              value: String(configValue.logLevel || 'info'),
              style: { padding: '6px 8px', borderRadius: '6px', border: '1px solid #c9cdd4', background: '#fff', minWidth: '180px' },
              onChange: function (event) { var v = event.target.value; setConfig(function (c) { return Object.assign({}, c, { logLevel: v }); }); },
            },
              h('option', { value: 'debug' }, 'debug · 最详细'),
              h('option', { value: 'info' }, 'info · 默认'),
              h('option', { value: 'warn' }, 'warn · 仅警告与错误'),
              h('option', { value: 'error' }, 'error · 仅错误')
            ),
            h('span', { className: 'em-help' }, logFile ? ('日志文件：' + logFile) : '日志文件位于 <DSH_HOME>/engine-mode/logs/engine-mode.log')
          ),
          h('div', { className: 'em-actions', style: { marginTop: '8px' } },
            h('button', { type: 'button', className: 'em-btn', disabled: logBusy !== '', onClick: loadLogs },
              logBusy === 'load' ? h(Spinner) : null,
              logBusy === 'load' ? '读取中…' : '查看最近日志'
            )
          ),
          logText ? h('textarea', { className: 'em-textarea', readOnly: true, value: logText, style: { marginTop: '8px', minHeight: '160px', fontFamily: 'ui-monospace, monospace', fontSize: '12px' } }) : null
        );
      }

      function renderConfig() {
        return h('div', null,
          h('div', { className: 'em-card' },
            h('h2', null, '行为开关'),
            h('p', { className: 'em-desc' }, '配置保存在本机 <DSH_HOME>/engine-mode/config.json，作用于之后创建或重启后的工程模式会话。'),
            switchRow('em-intent-guard', '操作者意图优先', '向会话注入意图优先与关键操作拦截提示。', configValue.intentGuard, function (v) { setConfig(function (c) { return Object.assign({}, c, { intentGuard: v }); }); }),
            switchRow('em-review-loop', '循环审核', '交付前按任务书与交付物执行 engineering-review 循环，以 review_gate.js check 返回 0 为通过证据。', configValue.reviewLoop, function (v) { setConfig(function (c) { return Object.assign({}, c, { reviewLoop: v }); }); }),
            switchRow('em-auto-update', '自动获取更新', '启动/打开控制台时自动检查并安装更新（覆盖安装后重启生效），并清理安装包与旧包。', configValue.autoUpdate, function (v) { setConfig(function (c) { return Object.assign({}, c, { autoUpdate: v }); }); }),
            h('div', { className: 'em-field', style: { marginTop: '14px' } },
              h('label', { className: 'em-label', htmlFor: 'em-review-strictness' }, '循环审核严格程度'),
              h('select', {
                id: 'em-review-strictness',
                value: String(configValue.reviewStrictness || 2),
                style: { padding: '6px 8px', borderRadius: '6px', border: '1px solid #c9cdd4', background: '#fff', minWidth: '180px' },
                onChange: function (event) { var v = Number(event.target.value) || 2; setConfig(function (c) { return Object.assign({}, c, { reviewStrictness: v }); }); },
              },
                h('option', { value: '1' }, '1 · 宽松'),
                h('option', { value: '2' }, '2 · 标准（默认）'),
                h('option', { value: '3' }, '3 · 严格'),
                h('option', { value: '4' }, '4 · 极严')
              ),
              h('span', { className: 'em-help' }, '档位越高要求越高：所需审查角色数、最少复审轮次与独立复核随之增加。')
            )
          ),
          h('div', { className: 'em-card' },
            h('h2', null, '自定义与模板'),
            h('div', { className: 'em-field' },
              h('label', { className: 'em-label', htmlFor: 'em-custom-instructions' }, '自定义工程指引'),
              h('textarea', {
                id: 'em-custom-instructions', className: 'em-textarea', maxLength: 8000,
                placeholder: '例如：论文正文使用中文，术语中英对照；机械图纸优先采用 GB/T 标准；每次修改后先列出自检清单…',
                value: configValue.customInstructions || '',
                onChange: function (event) {
                  const value = event.target.value;
                  setConfig(function (current) { return Object.assign({}, current, { customInstructions: value }); });
                },
              }),
              h('span', { className: 'em-help' }, '会追加到工程模式系统提示词，最多 8000 字符。')
            ),
            h('div', { className: 'em-field' },
              h('label', { className: 'em-label', htmlFor: 'em-template-folder' }, '论文模板文件夹'),
              h('input', {
                id: 'em-template-folder', type: 'text', className: 'em-input', maxLength: 2000,
                placeholder: '例如：D:\\资料\\论文模板',
                value: configValue.templateFolder || '',
                onChange: function (event) {
                  const value = event.target.value;
                  setConfig(function (current) { return Object.assign({}, current, { templateFolder: value }); });
                },
              }),
              h('span', { className: 'em-help' }, '本机绝对路径；保存时校验目录存在。留空表示不使用。写作时复制模板副本套用，不修改原文件。')
            ),
            h('div', { className: 'em-list-head', style: { marginTop: '4px' } },
              h('span', { className: 'em-label' }, '已识别模板'),
              h('span', { className: 'em-count' }, templates.length + ' 个')
            ),
            h(TemplateFolderList, { items: templates, folder: configValue.templateFolder })
          ),
          renderLogCard(),
          renderUpdateCard(),
          h('div', { className: 'em-actions' },
            h('button', { type: 'button', className: 'em-btn', disabled: busy !== '', onClick: function () { refresh(false); } }, '刷新'),
            h('button', { type: 'button', className: 'em-btn em-btn-primary', disabled: busy !== '', onClick: saveConfig },
              busy === 'config' ? h(Spinner) : null,
              busy === 'config' ? '正在保存…' : '保存配置'
            )
          )
        );
      }

      return h('div', { className: 'em-page' },
        h('style', null, CSS),
        h('div', { className: 'em-wrap' },
          h('div', { className: 'em-head' },
            h('div', null,
              h('h1', { className: 'em-title' }, h(EngineModeIcon, { size: 20 }), '工程模式 · 控制台'),
              h('p', { className: 'em-sub' }, '统一配置：行为开关、自定义指引与论文模板、版本与更新。')
            ),
            h('button', { type: 'button', className: 'em-btn', onClick: goBack }, '返回会话')
          ),
          notice ? h('div', { className: 'em-alert em-alert-ok', role: 'status' }, notice) : null,
          error ? h('div', { className: 'em-alert em-alert-error', role: 'alert' }, error) : null,
          renderConfig()
        )
      );
    }

    // ===== 右侧边栏 · 小队可视化 =====
    const TEAMS_TAB_ID = 'dsh-engine-mode/teams';
    const TEAMS_TAB_KIND = 'engine-teams';
    const TEAMS_PREFIX = 'dsh-resource://engine-teams/';
    function teamAddress(teamId) { return TEAMS_PREFIX + encodeURIComponent(String(teamId)); }
    function parseTeamAddress(address) {
      if (typeof address !== 'string' || !address.startsWith(TEAMS_PREFIX)) return null;
      const raw = address.slice(TEAMS_PREFIX.length);
      if (!raw) return null;
      try { return decodeURIComponent(raw); } catch (error) { return raw; }
    }
    function teamStatusLabel(status) {
      const map = { active: '进行中', done: '已完成', complete: '已完成', closed: '已结束', archived: '已归档', paused: '已暂停' };
      return map[String(status || '')] || String(status || '进行中');
    }

    // Member status palette + labels; mirrors the host-derived roster status.
    const MEMBER_STATUS_META = {
      active: { label: '活跃', color: '#2ecc71' },
      waiting: { label: '待处理', color: '#f1c40f' },
      idle: { label: '空闲', color: '#95a5a6' },
      silent: { label: '未发言', color: '#5b6470' },
      done: { label: '已完成', color: '#3498db' },
    };
    const BROADCAST_NODE = '__broadcast__';
    function memberStatusMeta(status) { return MEMBER_STATUS_META[status] || MEMBER_STATUS_META.idle; }
    // Member-pool status palette (active/standby/released) + graph node builder so
    // the auto-created squad (including standby members) shows up in the graph.
    const POOL_STATUS_META = {
      active: { label: '活跃', color: '#2ecc71' },
      standby: { label: '待命', color: '#95a5a6' },
      released: { label: '已退出', color: '#5b6470' },
    };
    function poolStatusMeta(status) { return POOL_STATUS_META[status] || POOL_STATUS_META.standby; }
    function buildGraphNodes(roster, pool, edges) {
      const map = {};
      const order = [];
      function add(node) { if (!node || map[node.id]) return; map[node.id] = node; order.push(node.id); }
      (roster || []).forEach(function (r) {
        const isCap = r.role === 'captain';
        add({ id: r.id, role: r.role, label: isCap ? '队长' : r.id, color: memberStatusMeta(r.status).color });
      });
      (pool || []).forEach(function (m) {
        if (!m || m.status === 'released' || map[m.name]) return;
        add({ id: m.name, role: 'member', label: m.name, color: poolStatusMeta(m.status).color });
      });
      const nodes = order.map(function (id) { return map[id]; });
      if ((edges || []).some(function (e) { return e.to === BROADCAST_NODE; })) nodes.push({ id: BROADCAST_NODE, role: 'broadcast', label: '全体', color: '#8a7ff0' });
      return nodes;
    }
    function relativeTime(iso, nowMs) {
      if (!iso) return '—';
      const then = Date.parse(iso);
      if (Number.isNaN(then)) return '—';
      const diff = nowMs - then;
      if (diff < 60000) return '刚刚';
      const min = Math.floor(diff / 60000);
      if (min < 60) return min + ' 分钟前';
      const hr = Math.floor(min / 60);
      if (hr < 24) return hr + ' 小时前';
      return Math.floor(hr / 24) + ' 天前';
    }
    // Circular layout: captain (if any) at the center, everyone else on a ring.
    function layoutTeamGraph(nodes) {
      const captain = nodes.find(function (n) { return n.role === 'captain'; });
      const ring = nodes.filter(function (n) { return n !== captain; });
      const cx = 160, cy = 132, R = Math.max(58, Math.min(96, 30 + ring.length * 10));
      const pos = {};
      ring.forEach(function (n, i) {
        const angle = -Math.PI / 2 + (i / Math.max(1, ring.length)) * Math.PI * 2;
        pos[n.id] = { x: cx + R * Math.cos(angle), y: cy + R * Math.sin(angle) };
      });
      if (captain) pos[captain.id] = { x: cx, y: cy };
      return { nodes: nodes, pos: pos };
    }
    function TeamGraph(props) {
      const edges = props.edges || [];
      const nodes = props.nodes || [];
      const [hover, setHover] = useState('');
      const layout = layoutTeamGraph(nodes);
      const pos = layout.pos;
      const radius = layout.nodes.filter(function (n) { return n.role !== 'captain'; }).length > 7 ? 14 : 16;
      const lines = edges.map(function (edge, i) {
        const a = pos[edge.from], b = pos[edge.to];
        if (!a || !b) return null;
        const active = !hover || edge.from === hover || edge.to === hover;
        return h('line', {
          key: 'e' + i, x1: a.x, y1: a.y, x2: b.x, y2: b.y,
          stroke: edge.broadcast ? '#8a7ff0' : 'var(--dsw-alias-label-tertiary, #9aa4b2)',
          strokeWidth: 1.2 + Math.min(edge.count, 6) * 0.7,
          strokeDasharray: edge.broadcast ? '4 3' : undefined,
          strokeOpacity: active ? 0.9 : 0.12,
          markerEnd: 'url(#tms-arrow)',
        });
      });
      const nodeEls = layout.nodes.map(function (node) {
        const p = pos[node.id];
        if (!p) return null;
        const color = node.color || '#95a5a6';
        const connected = !hover || hover === node.id || edges.some(function (e) {
          return (e.from === node.id && e.to === hover) || (e.to === node.id && e.from === hover);
        });
        const isCaptain = node.role === 'captain';
        return h('g', {
          key: 'n' + node.id, transform: 'translate(' + p.x + ',' + p.y + ')',
          style: { cursor: 'default' }, opacity: connected ? 1 : 0.3,
          onMouseEnter: function () { setHover(node.id); },
          onMouseLeave: function () { setHover(''); },
        },
          h('circle', { r: radius, fill: color, stroke: isCaptain ? 'var(--dsw-alias-state-business-primary, #6c5ce7)' : 'var(--dsw-alias-bg-base, #fff)', strokeWidth: isCaptain ? 3 : 2 }),
          h('text', { x: 0, y: 4, textAnchor: 'middle', fontSize: radius < 16 ? 9 : 11, fontWeight: 600, fill: '#fff' }, String(node.id === BROADCAST_NODE ? '全' : node.id).slice(0, 1).toUpperCase()),
          h('text', { x: 0, y: radius + 12, textAnchor: 'middle', fontSize: 9.5, fill: 'var(--dsw-alias-label-secondary, #666)' }, node.label || (node.id === BROADCAST_NODE ? '全体' : (isCaptain ? '队长' : node.id)))
        );
      });
      return h('svg', { viewBox: '0 0 320 280', style: { width: '100%', height: 'auto', display: 'block', overflow: 'visible' } },
        h('defs', null, h('marker', { id: 'tms-arrow', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto-start-reverse' },
          h('path', { d: 'M0,0 L10,5 L0,10 z', fill: 'var(--dsw-alias-label-tertiary, #9aa4b2)' })
        )),
        lines, nodeEls
      );
    }

    const TEAMS_CSS = [
      '.tms-page{display:flex;flex-direction:column;gap:12px;height:100%;overflow:auto;padding:14px 14px 20px;box-sizing:border-box;color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.55}',
      '.tms-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px}',
      '.tms-h2{margin:0;font-size:15px;font-weight:600}',
      '.tms-count{font-size:12px;color:var(--dsw-alias-label-tertiary)}',
      '.tms-alert{border-radius:8px;padding:8px 10px;font-size:12px;background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 12%,transparent);color:var(--dsw-alias-state-error-primary);word-break:break-word}',
      '.tms-team-tabs{display:flex;flex-wrap:wrap;gap:6px}',
      '.tms-team-tab{font:inherit;font-size:12px;padding:3px 9px;border-radius:999px;border:0.5px solid var(--dsw-alias-border-l3);background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.tms-team-tab-active{background:var(--dsw-alias-state-business-primary);color:var(--dsw-alias-label-primary-foreground);border-color:transparent}',
      '.tms-detail{display:flex;flex-direction:column;gap:14px}',
      '.tms-team-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px}',
      '.tms-team-title{font-size:14px;font-weight:600;word-break:break-word}',
      '.tms-status{font-size:11px;padding:1px 8px;border-radius:999px;background:var(--dsw-alias-bg-layer-3);color:var(--dsw-alias-label-secondary)}',
      '.tms-meta{font-size:12px;color:var(--dsw-alias-label-tertiary)}',
      '.tms-sec{display:flex;flex-direction:column;gap:8px}',
      '.tms-sec-title{margin:0;font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary)}',
      '.tms-members{display:flex;flex-wrap:wrap;gap:8px}',
      '.tms-member{display:inline-flex;align-items:center;gap:8px;padding:5px 10px;border-radius:8px;border:0.5px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1,transparent)}',
      '.tms-member-name{font-weight:500}',
      '.tms-member-owned{font-size:11px;color:var(--dsw-alias-label-tertiary)}',
      '.tms-artifacts{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}',
      '.tms-artifact{display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:8px;background:var(--dsw-alias-bg-layer-2,rgba(0,0,0,.03));font-size:12px}',
      '.tms-art-name{font-weight:500;word-break:break-word}',
      '.tms-art-from{color:var(--dsw-alias-label-secondary)}',
      '.tms-art-hash{margin-left:auto;font-size:11px;color:var(--dsw-alias-label-tertiary);font-family:"JetBrains Mono",ui-monospace,monospace}',
      '.tms-msgs{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}',
      '.tms-msg{border-left:2px solid var(--dsw-alias-border-l3);padding:6px 0 6px 10px;display:flex;flex-direction:column;gap:3px}',
      '.tms-msg-broadcast{border-left-color:var(--dsw-alias-state-business-primary)}',
      '.tms-msg-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '.tms-msg-route{font-weight:600;font-size:12px}',
      '.tms-tag-bc{font-size:10px;padding:0 6px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 16%,transparent);color:var(--dsw-alias-state-business-primary)}',
      '.tms-msg-time{margin-left:auto;font-size:11px;color:var(--dsw-alias-label-tertiary)}',
      '.tms-msg-subject{font-weight:500;word-break:break-word}',
      '.tms-msg-body{white-space:pre-wrap;word-break:break-word;color:var(--dsw-alias-label-secondary)}',
      '.tms-refs{display:flex;flex-wrap:wrap;gap:5px;margin-top:2px}',
      '.tms-ref{font-size:10px;padding:1px 6px;border-radius:999px;background:var(--dsw-alias-bg-layer-3);color:var(--dsw-alias-label-tertiary);font-family:"JetBrains Mono",ui-monospace,monospace}',
      '.tms-empty,.tms-empty-sm{display:flex;align-items:center;gap:8px;color:var(--dsw-alias-label-tertiary)}',
      '.tms-empty{min-height:120px;justify-content:center;text-align:center}',
      '.tms-empty-sm{padding:8px 0;font-size:12px}',
      '.tms-entry-btn{font:inherit;font-size:12px;line-height:18px;color:inherit;background:transparent;border:0.5px solid var(--dsw-alias-border-l2,color-mix(in srgb,currentColor 22%,transparent));border-radius:8px;padding:2px 9px;cursor:pointer;white-space:nowrap}',
      '.tms-entry-btn:hover{background:var(--dsw-alias-interactive-bg-hover)}',
      '.tms-sec-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}',
      '.tms-legend{display:flex;flex-wrap:wrap;gap:10px;font-size:11px;color:var(--dsw-alias-label-tertiary)}',
      '.tms-legend-item{display:inline-flex;align-items:center;gap:4px}',
      '.tms-dot{display:inline-block;width:8px;height:8px;border-radius:50%;flex:none}',
      '.tms-graph-wrap{border:0.5px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-layer-1,transparent);padding:4px 6px}',
      '.tms-roster{display:flex;flex-direction:column;gap:2px}',
      '.tms-roster-row{display:flex;align-items:center;gap:8px;padding:5px 4px;border-bottom:0.5px solid var(--dsw-alias-border-l2);font-size:12px}',
      '.tms-roster-row:last-child{border-bottom:none}',
      '.tms-roster-name{font-weight:500;word-break:break-word}',
      '.tms-roster-status{font-size:11px;font-weight:600}',
      '.tms-roster-meta{color:var(--dsw-alias-label-tertiary);font-size:11px}',
      '.tms-roster-time{margin-left:auto;color:var(--dsw-alias-label-tertiary);font-size:11px;white-space:nowrap}',
      '.tms-help{font-size:12px;color:var(--dsw-alias-label-tertiary);margin-bottom:2px}',
    ].join('\n');

    function TeamPanel(props) {
      const sessionId = props.sessionId;
      const useTabInfo = props.useTabInfo;
      const initialTeamId = (function () {
        try {
          const info = useTabInfo && useTabInfo();
          const tab = info && info.tab;
          const parsed = parseTeamAddress(tab && tab.contentId);
          if (parsed) return parsed;
          const nav = tab && tab.navigation;
          if (nav && typeof nav.teamId === 'string') return nav.teamId;
        } catch (error) { /* ignore */ }
        return '';
      })();
      const [teams, setTeams] = useState([]);
      const [team, setTeam] = useState(null);
      const [pool, setPool] = useState([]);
      const [selected, setSelected] = useState(initialTeamId);
      const [error, setError] = useState('');
      const [loading, setLoading] = useState(true);
      const selectedRef = useRef(initialTeamId);
      const tickRef = useRef(null);

      useEffect(function () {
        let alive = true;
        let timer = null;
        async function tick() {
          try {
            const res = await apiRequest('/teams?sessionId=' + encodeURIComponent(sessionId));
            if (!alive) return;
            const list = Array.isArray(res.teams) ? res.teams : [];
            setTeams(list);
            setPool(Array.isArray(res.members) ? res.members : []);
            let sel = selectedRef.current;
            if (!sel || !list.some(function (t) { return t.id === sel; })) sel = list.length ? list[0].id : '';
            selectedRef.current = sel;
            setSelected(sel);
            if (sel) {
              const det = await apiRequest('/team?sessionId=' + encodeURIComponent(sessionId) + '&teamId=' + encodeURIComponent(sel));
              if (!alive) return;
              setTeam(det.team || null);
            } else {
              setTeam(null);
            }
            setError('');
          } catch (err) {
            if (alive) setError(String(err && err.message ? err.message : err));
          } finally {
            if (alive) setLoading(false);
          }
        }
        tickRef.current = tick;
        tick();
        timer = setInterval(function () {
          if (typeof document === 'undefined' || document.visibilityState !== 'hidden') tick();
        }, 2500);
        return function () { alive = false; if (timer) clearInterval(timer); tickRef.current = null; };
      }, [sessionId]);

      function chooseTeam(idValue) {
        selectedRef.current = idValue;
        setSelected(idValue);
        if (tickRef.current) tickRef.current();
      }

      function renderDetail() {
        const poolList = Array.isArray(pool) ? pool : [];
        const poolSection = poolList.length
          ? h('section', { className: 'tms-sec' },
              h('div', { className: 'tms-sec-head' },
                h('h3', { className: 'tms-sec-title' }, '成员池（小队）'),
                h('span', { className: 'tms-count' }, poolList.length + ' 人')
              ),
              h('div', { className: 'tms-roster' }, poolList.map(function (m) {
                const pm = poolStatusMeta(m.status);
                const inTeam = team && Array.isArray(team.members) && team.members.indexOf(m.name) >= 0;
                return h('div', { key: m.name, className: 'tms-roster-row' },
                  h('span', { className: 'tms-dot', style: { background: pm.color } }),
                  h('span', { className: 'tms-roster-name' }, m.name + (m.role ? ' · ' + m.role : '')),
                  h('span', { className: 'tms-roster-status', style: { color: pm.color } }, pm.label),
                  inTeam ? h('span', { className: 'tms-member-owned' }, '本队') : null,
                  m.lastTaskId ? h('span', { className: 'tms-roster-meta' }, '任务 ' + m.lastTaskId) : null
                );
              }))
            )
          : null;
        if (!team) {
          if (loading && !teams.length && !poolList.length) return h('div', { className: 'tms-empty' }, h(Spinner), h('span', null, '正在读取小队数据…'));
          if (poolList.length) return h('div', { className: 'tms-detail' },
            h('div', { className: 'tms-help' }, '尚未建队；以下为当前成员池（建队后显示通讯关系图）。'),
            poolSection
          );
          return h('div', { className: 'tms-empty' }, teams.length ? '选择一支小队查看详情。' : '尚未发现小队。工程模式开始建队任务后会自动出现在这里。');
        }
        const members = Array.isArray(team.members) ? team.members : [];
        const artifacts = Array.isArray(team.artifacts) ? team.artifacts : [];
        const messages = Array.isArray(team.messages) ? team.messages : [];
        const roster = Array.isArray(team.roster) ? team.roster : [];
        const edges = Array.isArray(team.edges) ? team.edges : [];
        const nodes = buildGraphNodes(roster, poolList, edges);
        const nowMs = Date.now();
        const legend = h('div', { className: 'tms-legend' }, Object.keys(MEMBER_STATUS_META).map(function (key) {
          const meta = MEMBER_STATUS_META[key];
          return h('span', { key: key, className: 'tms-legend-item' }, h('span', { className: 'tms-dot', style: { background: meta.color } }), meta.label);
        }));
        const recent = messages.slice(-20).reverse();
        return h('div', { className: 'tms-detail' },
          h('div', { className: 'tms-team-head' },
            h('span', { className: 'tms-team-title' }, team.title || team.id),
            h('span', { className: 'tms-status' }, teamStatusLabel(team.status)),
            h('span', { className: 'tms-meta' }, members.length + ' 成员 · ' + messages.length + ' 通讯 · ' + artifacts.length + ' 产物')
          ),
          poolSection,
          h('section', { className: 'tms-sec' },
            h('div', { className: 'tms-sec-head' }, h('h3', { className: 'tms-sec-title' }, '通讯关系图'), legend),
            nodes.length
              ? h('div', { className: 'tms-graph-wrap' }, h(TeamGraph, { nodes: nodes, edges: edges }))
              : h('div', { className: 'tms-empty-sm' }, '暂无成员与通讯')
          ),
          h('section', { className: 'tms-sec' },
            h('h3', { className: 'tms-sec-title' }, '成员活跃度'),
            roster.length
              ? h('div', { className: 'tms-roster' }, roster.map(function (member) {
                  const meta = memberStatusMeta(member.status);
                  return h('div', { key: member.id, className: 'tms-roster-row' },
                    h('span', { className: 'tms-dot', style: { background: meta.color } }),
                    h('span', { className: 'tms-roster-name' }, (member.role === 'captain' ? '队长 · ' : '') + member.id),
                    h('span', { className: 'tms-roster-status', style: { color: meta.color } }, meta.label),
                    h('span', { className: 'tms-roster-meta' }, member.sent + ' 发 · ' + member.received + ' 收' + (member.artifactCount ? ' · ' + member.artifactCount + ' 产物' : '')),
                    h('span', { className: 'tms-roster-time' }, relativeTime(member.lastActiveAt, nowMs))
                  );
                }))
              : h('div', { className: 'tms-empty-sm' }, '暂无成员')
          ),
          artifacts.length
            ? h('section', { className: 'tms-sec' },
                h('h3', { className: 'tms-sec-title' }, '小队产物'),
                h('ul', { className: 'tms-artifacts' }, artifacts.map(function (artifact, index) {
                  return h('li', { key: index, className: 'tms-artifact' },
                    h('span', { className: 'tms-art-name' }, artifact.name || '(未命名)'),
                    h('span', { className: 'tms-art-from' }, artifact.from || '—'),
                    h('code', { className: 'tms-art-hash', title: artifact.sha256 || '' }, (artifact.sha256 || '').slice(0, 10))
                  );
                }))
              )
            : null,
          messages.length
            ? h('section', { className: 'tms-sec' },
                h('h3', { className: 'tms-sec-title' }, '通讯明细'),
                h('ol', { className: 'tms-msgs' }, recent.map(function (message, index) {
                  return h('li', { key: message.id || index, className: 'tms-msg' + (message.broadcast ? ' tms-msg-broadcast' : '') },
                    h('div', { className: 'tms-msg-head' },
                      h('span', { className: 'tms-msg-route' }, message.from + ' → ' + (message.broadcast ? '全体' : message.to)),
                      message.broadcast ? h('span', { className: 'tms-tag-bc' }, '广播') : null,
                      h('time', { className: 'tms-msg-time' }, formatTime(message.at))
                    ),
                    message.subject ? h('div', { className: 'tms-msg-subject' }, message.subject) : null,
                    message.body ? h('div', { className: 'tms-msg-body' }, message.body) : null,
                    (message.refs && message.refs.length)
                      ? h('div', { className: 'tms-refs' }, message.refs.map(function (ref, i) { return h('span', { key: i, className: 'tms-ref' }, ref); }))
                      : null
                  );
                }))
              )
            : null
        );
      }

      const teamTabs = teams.length > 1
        ? h('div', { className: 'tms-team-tabs' }, teams.map(function (item) {
            return h('button', {
              key: item.id, type: 'button',
              className: 'tms-team-tab' + (item.id === selected ? ' tms-team-tab-active' : ''),
              onClick: function () { chooseTeam(item.id); },
            }, item.title || item.id);
          }))
        : null;

      return h('div', { className: 'tms-page' },
        h('style', null, TEAMS_CSS),
        h('div', { className: 'tms-head' },
          h('h2', { className: 'tms-h2' }, '小队可视化'),
          teams.length ? h('span', { className: 'tms-count' }, teams.length + ' 支小队') : null
        ),
        error ? h('div', { className: 'tms-alert', role: 'alert' }, error) : null,
        teamTabs,
        renderDetail()
      );
    }

    // Per-conversation header entry: shows a button once teams exist and
    // auto-opens the sidebar tab the moment a new team starts a task.
    function TeamsEntry(props) {
      const sessionId = props.sessionId;
      const openTeams = props.openTeams;
      const [teamCount, setTeamCount] = useState(0);
      const [memberCount, setMemberCount] = useState(0);
      const known = useRef(null);
      useEffect(function () {
        let alive = true;
        let timer = null;
        async function tick() {
          try {
            const res = await apiRequest('/teams?sessionId=' + encodeURIComponent(sessionId));
            if (!alive) return;
            const list = Array.isArray(res.teams) ? res.teams : [];
            const mem = Array.isArray(res.members) ? res.members : [];
            setTeamCount(list.length);
            setMemberCount(mem.length);
            const keys = list.map(function (t) { return 't:' + t.id; }).concat(mem.map(function (m) { return 'm:' + m.name; }));
            if (known.current === null) {
              known.current = new Set(keys);
            } else {
              const fresh = keys.filter(function (k) { return !known.current.has(k); });
              keys.forEach(function (k) { if (known.current) known.current.add(k); });
              if (fresh.length && typeof openTeams === 'function') openTeams();
            }
          } catch (error) { /* keep last state; retry next tick */ }
        }
        tick();
        timer = setInterval(function () {
          if (typeof document === 'undefined' || document.visibilityState !== 'hidden') tick();
        }, 4000);
        return function () { alive = false; if (timer) clearInterval(timer); };
      }, [sessionId]);
      const parts = [];
      if (memberCount) parts.push(memberCount + ' 人');
      if (teamCount) parts.push(teamCount + ' 队');
      return h('button', {
        type: 'button', className: 'tms-entry-btn',
        title: '在右侧栏打开工程模式小队可视化（成员池 + 关系图 + 状态）',
        onClick: function () { if (typeof openTeams === 'function') openTeams(); },
      }, '小队可视化' + (parts.length ? ' (' + parts.join(' · ') + ')' : ''));
    }

    function apply(ctx) {
      const disposers = [];
      const keep = function (disposer) { if (typeof disposer === 'function') disposers.push(disposer); };
      keep(ctx.slots.inject('main', function () {
        return ctx.slots.register({ name: 'main', key: PANEL_ID }, function (ownerProps) {
          return h(EngineModePage, { ctx: ctx, ownerProps: ownerProps });
        });
      }));
      keep(ctx.slots.inject('sidebar.panellist', function () {
        return ctx.slots.register({ name: 'sidebar.panellist', id: PANEL_ID, order: 15, label: '工程模式' }, EngineModeIcon);
      }));
      // 右侧边栏：注册「小队可视化」标签类型、面板体与会话头入口；新小队出现时自动打开。
      if (typeof ctx.inject === 'function') {
        ctx.inject(['sidebarRight', 'sidebarRightTabs'], function (native) {
          native.effect(function () {
            return native.sidebarRightTabs.register({
              id: TEAMS_TAB_ID,
              kind: TEAMS_TAB_KIND,
              patterns: [TEAMS_PREFIX + '**'],
              priority: 'builtin',
              canOpen: function (address) { return parseTeamAddress(address) !== null; },
              title: function (address) {
                const teamId = parseTeamAddress(address);
                return teamId && teamId !== '__current__' ? '小队 · ' + teamId : '小队可视化';
              },
            });
          });
          native.effect(function () {
            return native.slots.inject('sidebar.right.pane.tab', function () {
              return native.slots.register({ name: 'sidebar.right.pane.tab', key: TEAMS_TAB_ID }, function (tabProps) {
                return h(TeamPanel, { sessionId: tabProps.sessionId, useTabInfo: tabProps.useTabInfo });
              });
            });
          });
          native.effect(function () {
            return native.slots.inject('conversation.session.header.actions', function () {
              return native.slots.register({
                name: 'conversation.session.header.actions',
                id: 'engine-teams-entry',
                order: 56,
                inject: function () {
                  return {
                    openTeams: function () {
                      try { native.sidebarRight.openResource(teamAddress('__current__'), { kind: TEAMS_TAB_KIND }); }
                      catch (error) { /* sidebar unavailable in this host */ }
                    },
                  };
                },
              }, TeamsEntry);
            });
          });
        });
      }
      return function () {
        for (const dispose of disposers.reverse()) {
          try { dispose(); } catch (error) { /* already collapsed */ }
        }
        try {
          if (ctx.layout && ctx.layout.panelInfo && typeof ctx.layout.panelInfo.getSnapshot === 'function') {
            const snapshot = ctx.layout.panelInfo.getSnapshot();
            if (snapshot && snapshot.activePanelId === PANEL_ID && typeof ctx.layout.selectPanel === 'function') ctx.layout.selectPanel(null);
          }
        } catch (error) { /* leave another panel untouched */ }
      };
    }

    return { inject: ['slots', 'layout'], apply: apply };
  },
});
