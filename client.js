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
          setData({ templates: res.templates || [] });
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
            customInstructions: (config && config.customInstructions) || '',
            templateFolder: (config && config.templateFolder) || '',
            autoUpdate: !!(config && config.autoUpdate),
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
          if (res && res.autoUpdate && res.updateAvailable && !res.staged) void downloadUpdate();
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
      const configValue = config || { intentGuard: true, reviewLoop: false, customInstructions: '', templateFolder: '', autoUpdate: false };
      const tabs = [
        { id: 'config', label: '基础配置' },
        { id: 'templates', label: '模板文件夹' },
      ];

      function renderUpdateCard() {
        const info = updateInfo || {};
        const currentVersion = info.current || version || '';
        const latest = info.latest || '';
        let statusText = '点击“检查更新”以获取最新版本信息。';
        if (info.error) statusText = '检查失败：' + info.error;
        else if (updateBusy === 'check') statusText = '正在检查更新…';
        else if (info.staged) statusText = '已下载 v' + info.staged.version + ' 到本机暂存，重启/重载 DSH 后生效。';
        else if (info.updateAvailable) statusText = '发现新版本 v' + latest + '，可下载到本机暂存。';
        else if (latest) statusText = '已是最新版本。';
        return h('div', { className: 'em-card' },
          h('h2', null, '版本与更新'),
          h('p', { className: 'em-desc' }, '从 GitHub 仓库 IrisEinzbren-Aiyuan/dsh-engine-mode 获取最新发布。自动获取只把发布包下载到本机暂存目录（<DSH_HOME>/engine-mode/updates/），不会覆盖正在运行的插件；重启/重载 DSH 后生效。'),
          h('div', { className: 'em-meta-line' },
            h('span', null, '当前版本 ', h('strong', null, currentVersion ? 'v' + currentVersion : '未知')),
            latest ? h('span', null, '最新版本 ', h('strong', null, 'v' + latest)) : null
          ),
          h('div', { className: 'em-help', style: { marginTop: '6px' } }, statusText),
          info.staged ? h('div', { className: 'em-help', style: { marginTop: '2px', wordBreak: 'break-all' } }, '暂存位置：' + info.staged.path) : null,
          info.htmlUrl ? h('div', { className: 'em-help', style: { marginTop: '2px' } }, h('a', { href: info.htmlUrl, target: '_blank', rel: 'noopener noreferrer' }, '打开发布页面')) : null,
          h('label', { className: 'em-switch-row', htmlFor: 'em-auto-update', style: { marginTop: '14px' } },
            h('span', null,
              h('span', { className: 'em-label', style: { display: 'block' } }, '自动获取更新'),
              h('span', { className: 'em-help' }, '开启后，插件启动或打开控制台时会自动检查，并把新版发布包下载到本机暂存目录；不会自动覆盖当前插件。')
            ),
            h('input', {
              id: 'em-auto-update', type: 'checkbox', role: 'switch', className: 'em-switch',
              checked: !!configValue.autoUpdate,
              onChange: function (event) {
                const value = event.target.checked;
                setConfig(function (current) { return Object.assign({}, current, { autoUpdate: value }); });
              },
            })
          ),
          h('div', { className: 'em-actions', style: { marginTop: '14px' } },
            h('button', { type: 'button', className: 'em-btn', disabled: updateBusy !== '', onClick: function () { refreshUpdate(true); } },
              updateBusy === 'check' ? h(Spinner) : null, updateBusy === 'check' ? '检查中…' : '检查更新'
            ),
            (info.updateAvailable && !info.staged) ? h('button', { type: 'button', className: 'em-btn em-btn-primary', disabled: updateBusy !== '', onClick: downloadUpdate },
              updateBusy === 'download' ? h(Spinner) : null, updateBusy === 'download' ? '下载中…' : '下载更新'
            ) : null
          )
        );
      }

      function renderConfig() {
        return h('div', null,
          h('div', { className: 'em-card' },
            h('h2', null, '行为与提示词'),
            h('p', { className: 'em-desc' }, '配置保存在本机 DSH 数据目录的 engine-mode/config.json，作用于之后创建的工程模式会话。'),
            h('label', { className: 'em-switch-row', htmlFor: 'em-intent-guard' },
              h('span', null,
                h('span', { className: 'em-label', style: { display: 'block' } }, '操作者意图优先规则'),
                h('span', { className: 'em-help' }, '开启时，native.mjs 会向工程模式会话注入意图优先与关键操作拦截提示。')
              ),
              h('input', {
                id: 'em-intent-guard', type: 'checkbox', role: 'switch', className: 'em-switch',
                checked: !!configValue.intentGuard,
                onChange: function (event) {
                  const value = event.target.checked;
                  setConfig(function (current) { return Object.assign({}, current, { intentGuard: value }); });
                },
              })
            ),
            h('label', { className: 'em-switch-row', htmlFor: 'em-review-loop', style: { marginTop: '16px' } },
              h('span', null,
                h('span', { className: 'em-label', style: { display: 'block' } }, '循环审核'),
                h('span', { className: 'em-help' }, '开启后，工程模式会话在交付前应按任务书与交付物执行 engineering-review 循环（提交、审查、修改、复审），并以 review_gate.js check 返回 0 作为通过证据；关闭时保持按任务单独启用。')
              ),
              h('input', {
                id: 'em-review-loop', type: 'checkbox', role: 'switch', className: 'em-switch',
                checked: !!configValue.reviewLoop,
                onChange: function (event) {
                  const value = event.target.checked;
                  setConfig(function (current) { return Object.assign({}, current, { reviewLoop: value }); });
                },
              })
            ),
            h('div', { className: 'em-field', style: { marginTop: '16px', marginBottom: 0 } },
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
            )
          ),
          renderUpdateCard(),
          h('div', { className: 'em-actions' },
            h('button', { type: 'button', className: 'em-btn em-btn-primary', disabled: busy !== '', onClick: saveConfig },
              busy === 'config' ? h(Spinner) : null,
              busy === 'config' ? '正在保存…' : '保存配置'
            )
          )
        );
      }

      function renderTemplates() {
        return h('div', null,
          h('div', { className: 'em-card' },
            h('h2', null, '论文模板文件夹'),
            h('p', { className: 'em-desc' }, '指定一个存放论文模板的文件夹（绝对路径）。工程模式会话在撰写或排版论文时，会从该文件夹自动匹配最合适的模板（.docx / .dotx / .doc / .pdf 等），复制副本后套用，不会修改模板文件夹中的原文件。'),
            h('div', { className: 'em-field' },
              h('label', { className: 'em-label', htmlFor: 'em-template-folder' }, '模板文件夹路径'),
              h('input', {
                id: 'em-template-folder', type: 'text', className: 'em-input', maxLength: 2000,
                placeholder: '例如：D:\\资料\\论文模板',
                value: configValue.templateFolder || '',
                onChange: function (event) {
                  const value = event.target.value;
                  setConfig(function (current) { return Object.assign({}, current, { templateFolder: value }); });
                },
              }),
              h('span', { className: 'em-help' }, '必须是本机绝对路径；保存时会校验该目录是否存在。留空表示不使用模板文件夹。')
            ),
            h('div', { className: 'em-actions' },
              h('button', { type: 'button', className: 'em-btn', disabled: busy !== '', onClick: function () { refresh(false); } }, '扫描 / 刷新'),
              h('button', { type: 'button', className: 'em-btn em-btn-primary', disabled: busy !== '', onClick: saveConfig },
                busy === 'config' ? h(Spinner) : null,
                busy === 'config' ? '正在保存…' : '保存配置'
              )
            )
          ),
          h('div', { className: 'em-card' },
            h('div', { className: 'em-list-head' },
              h('h2', null, '已识别的模板文件'),
              h('span', { className: 'em-count' }, templates.length + ' 个')
            ),
            h('p', { className: 'em-desc', style: { marginTop: '4px' } }, '仅统计模板文件夹中的文档模板（.docx / .dotx / .doc / .dotm / .pdf）；此列表只读，不会修改原文件。'),
            h(TemplateFolderList, { items: templates, folder: configValue.templateFolder })
          )
        );
      }

      return h('div', { className: 'em-page' },
        h('style', null, CSS),
        h('div', { className: 'em-wrap' },
          h('div', { className: 'em-head' },
            h('div', null,
              h('h1', { className: 'em-title' }, h(EngineModeIcon, { size: 20 }), '工程模式 · 控制台'),
              h('p', { className: 'em-sub' }, '调整插件配置，指定论文模板文件夹并扫描可用模板。')
            ),
            h('button', { type: 'button', className: 'em-btn', onClick: goBack }, '返回会话')
          ),
          notice ? h('div', { className: 'em-alert em-alert-ok', role: 'status' }, notice) : null,
          error ? h('div', { className: 'em-alert em-alert-error', role: 'alert' }, error) : null,
          h('div', { className: 'em-tabs', role: 'tablist', 'aria-label': '工程模式控制台' },
            tabs.map(function (item) {
              return h('button', {
                key: item.id, type: 'button', role: 'tab', className: 'em-tab', 'data-active': tab === item.id ? 'true' : 'false',
                'aria-selected': tab === item.id, onClick: function () { clearMessages(); setTab(item.id); },
              }, item.label);
            })
          ),
          tab === 'config' ? renderConfig() : null,
          tab === 'templates' ? renderTemplates() : null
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
    // Circular layout: captain (if any) at the center, everyone else on a ring;
    // a virtual broadcast node joins the ring when broadcasts exist.
    function layoutTeamGraph(roster, edges) {
      const nodes = roster.map(function (r) { return { id: r.id, role: r.role, status: r.status }; });
      if (edges.some(function (e) { return e.to === BROADCAST_NODE; })) nodes.push({ id: BROADCAST_NODE, role: 'broadcast', status: 'broadcast' });
      const captain = nodes.find(function (n) { return n.role === 'captain'; });
      const ringNodes = nodes.filter(function (n) { return n !== captain; });
      const cx = 160, cy = 132, R = Math.max(58, Math.min(96, 30 + ringNodes.length * 10));
      const pos = {};
      ringNodes.forEach(function (n, i) {
        const angle = -Math.PI / 2 + (i / Math.max(1, ringNodes.length)) * Math.PI * 2;
        pos[n.id] = { x: cx + R * Math.cos(angle), y: cy + R * Math.sin(angle) };
      });
      if (captain) pos[captain.id] = { x: cx, y: cy };
      return { nodes: nodes, pos: pos };
    }
    function TeamGraph(props) {
      const edges = props.edges || [];
      const roster = props.roster || [];
      const [hover, setHover] = useState('');
      const layout = layoutTeamGraph(roster, edges);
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
        const meta = node.role === 'broadcast' ? { label: '全体', color: '#8a7ff0' } : memberStatusMeta(node.status);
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
          h('circle', { r: radius, fill: meta.color, stroke: isCaptain ? 'var(--dsw-alias-state-business-primary, #6c5ce7)' : 'var(--dsw-alias-bg-base, #fff)', strokeWidth: isCaptain ? 3 : 2 }),
          h('text', { x: 0, y: 4, textAnchor: 'middle', fontSize: radius < 16 ? 9 : 11, fontWeight: 600, fill: '#fff' }, String(node.id === BROADCAST_NODE ? '全' : node.id).slice(0, 1).toUpperCase()),
          h('text', { x: 0, y: radius + 12, textAnchor: 'middle', fontSize: 9.5, fill: 'var(--dsw-alias-label-secondary, #666)' }, node.id === BROADCAST_NODE ? '全体' : (isCaptain ? '队长' : node.id))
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
        if (!team) {
          if (loading && !teams.length) return h('div', { className: 'tms-empty' }, h(Spinner), h('span', null, '正在读取小队数据…'));
          return h('div', { className: 'tms-empty' }, teams.length ? '选择一支小队查看详情。' : '尚未发现小队。工程模式开始建队任务后会自动出现在这里。');
        }
        const members = Array.isArray(team.members) ? team.members : [];
        const artifacts = Array.isArray(team.artifacts) ? team.artifacts : [];
        const messages = Array.isArray(team.messages) ? team.messages : [];
        const roster = Array.isArray(team.roster) ? team.roster : [];
        const edges = Array.isArray(team.edges) ? team.edges : [];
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
          h('section', { className: 'tms-sec' },
            h('div', { className: 'tms-sec-head' }, h('h3', { className: 'tms-sec-title' }, '通讯关系图'), legend),
            roster.length
              ? h('div', { className: 'tms-graph-wrap' }, h(TeamGraph, { roster: roster, edges: edges }))
              : h('div', { className: 'tms-empty-sm' }, '暂无成员与通讯')
          ),
          h('section', { className: 'tms-sec' },
            h('h3', { className: 'tms-sec-title' }, '成员状态'),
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
      const [teams, setTeams] = useState(null);
      const known = useRef(null);
      useEffect(function () {
        let alive = true;
        let timer = null;
        async function tick() {
          try {
            const res = await apiRequest('/teams?sessionId=' + encodeURIComponent(sessionId));
            if (!alive) return;
            const list = Array.isArray(res.teams) ? res.teams : [];
            setTeams(list);
            const ids = list.map(function (t) { return t.id; });
            if (known.current === null) {
              known.current = new Set(ids);
            } else {
              const fresh = list.filter(function (t) { return !known.current.has(t.id); });
              ids.forEach(function (id) { if (known.current) known.current.add(id); });
              if (fresh.length && typeof openTeams === 'function') openTeams(fresh[0].id);
            }
          } catch (error) { /* keep last known state; retry next tick */ }
        }
        tick();
        timer = setInterval(function () {
          if (typeof document === 'undefined' || document.visibilityState !== 'hidden') tick();
        }, 4000);
        return function () { alive = false; if (timer) clearInterval(timer); };
      }, [sessionId]);
      if (!teams || !teams.length) return null;
      return h('button', {
        type: 'button', className: 'tms-entry-btn',
        title: '在右侧栏打开工程模式小队可视化',
        onClick: function () { if (typeof openTeams === 'function') openTeams(teams[0].id); },
      }, '小队(' + teams.length + ')');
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
                return teamId ? '小队 · ' + teamId : '小队可视化';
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
                    openTeams: function (teamId) {
                      try { native.sidebarRight.openResource(teamAddress(teamId), { kind: TEAMS_TAB_KIND }); }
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
