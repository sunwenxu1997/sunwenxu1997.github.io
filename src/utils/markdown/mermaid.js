/**
 * mermaid 图表渲染（懒加载）
 *
 * - 只有正文里真的出现 ```mermaid 围栏时才动态 import mermaid，其余文章零成本
 * - 与 highlight 一样走「DOM 挂载后异步增强」：同步阶段只留下 data-lang 占位
 * - 幂等：处理过的节点打 data-mermaid-rendered，watch 重复触发会跳过
 * - 失败兜底：语法错误时保留原始代码块 + 一条提示，不让整篇文章白屏
 */

const FONT_FAMILY =
  '"Inter", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", ui-sans-serif, system-ui, sans-serif'

/**
 * base 主题 + 显式 themeVariables
 * 不直接用 neutral / default，是因为它们自带直角、2px 硬描边和灰蓝连线，与站点 stone 色板不搭
 */
const THEME_VARIABLES = {
  fontFamily: FONT_FAMILY,
  fontSize: '13px',
  darkMode: false,
  background: '#ffffff',
  textColor: '#57534e',
  titleColor: '#292524',

  // 节点
  mainBkg: '#fafaf9',
  primaryColor: '#fafaf9',
  primaryTextColor: '#292524',
  primaryBorderColor: '#d6d3d1',
  secondaryColor: '#f5f5f4',
  secondaryTextColor: '#57534e',
  secondaryBorderColor: '#e7e5e4',
  tertiaryColor: '#ffffff',
  tertiaryTextColor: '#57534e',
  tertiaryBorderColor: '#e7e5e4',
  nodeBorder: '#d6d3d1',
  nodeTextColor: '#292524',

  // 连线与标签
  lineColor: '#a8a29e',
  defaultLinkColor: '#a8a29e',
  edgeLabelBackground: '#ffffff',

  // 子图
  clusterBkg: '#fafaf9',
  clusterBorder: '#e7e5e4',

  // 时序图
  actorBkg: '#ffffff',
  actorBorder: '#d6d3d1',
  actorTextColor: '#292524',
  actorLineColor: '#d6d3d1',
  signalColor: '#78716c',
  signalTextColor: '#57534e',
  labelBoxBkgColor: '#fafaf9',
  labelBoxBorderColor: '#e7e5e4',
  labelTextColor: '#292524',
  loopTextColor: '#57534e',
  noteBkgColor: '#fffbeb',
  noteBorderColor: '#fde68a',
  noteTextColor: '#78350f',
  activationBkgColor: '#f5f5f4',
  activationBorderColor: '#d6d3d1',
  sequenceNumberColor: '#ffffff',

  // 甘特图
  gridColor: '#e7e5e4',
  sectionBkgColor: '#ffffff',
  altSectionBkgColor: '#fafaf9',
  taskBkgColor: '#57534e',
  taskBorderColor: '#44403c',
  taskTextColor: '#ffffff',
  taskTextDarkColor: '#292524',
  taskTextOutsideColor: '#57534e',
  activeTaskBkgColor: '#292524',
  activeTaskBorderColor: '#1c1917',
  doneTaskBkgColor: '#d6d3d1',
  doneTaskBorderColor: '#a8a29e',
  critBkgColor: '#fef2f2',
  critBorderColor: '#fecaca',
  todayLineColor: '#b45309',

  // 状态图 / 类图
  labelColor: '#292524',
  altBackground: '#fafaf9',
  compositeBackground: '#ffffff',
  compositeTitleBackground: '#fafaf9',
  compositeBorder: '#e7e5e4',
  transitionColor: '#a8a29e',
  transitionLabelColor: '#57534e',
  stateBkg: '#fafaf9',
  stateLabelColor: '#292524',
  specialStateColor: '#d6d3d1',
  classText: '#292524',

  // ER 图
  attributeBackgroundColorOdd: '#ffffff',
  attributeBackgroundColorEven: '#fafaf9',

  // 饼图：中间调灰阶 + 深色文字（不能从近白开始，否则首扇区与卡片白底重合）
  pie1: '#cfcac6',
  pie2: '#b6b0ab',
  pie3: '#9d968f',
  pie4: '#8b857f',
  pie5: '#78716c',
  pie6: '#57534e',
  pie7: '#44403c',
  pie8: '#292524',
  pieStrokeColor: '#ffffff',
  pieOuterStrokeColor: '#a8a29e',
  pieTitleTextColor: '#292524',
  pieSectionTextColor: '#292524',
  pieLegendTextColor: '#57534e',
  pieTitleTextSize: '14px',
  pieSectionTextSize: '12px',
  pieLegendTextSize: '12px',

  // 旅程 / 象限图
  fillType0: '#fafaf9',
  fillType1: '#f5f5f4',
  fillType2: '#e7e5e4',
  fillType3: '#d6d3d1',
  quadrant1Fill: '#fafaf9',
  quadrant2Fill: '#f5f5f4',
  quadrant3Fill: '#e7e5e4',
  quadrant4Fill: '#d6d3d1',
  quadrantPointFill: '#292524',
  quadrantPointTextFill: '#292524',
  quadrantTitleFill: '#292524',
  errorBkgColor: '#fef2f2',
  errorTextColor: '#b91c1c'
}

/** mermaid 没有提供变量的部分：圆角、描边粗细、字号 */
const THEME_CSS = `
  .node rect, .node circle, .node ellipse, .node polygon { stroke-width: 1px; }
  .node rect { rx: 7px; ry: 7px; }
  .node .label, .nodeLabel { font-size: 13px; margin: 0; }
  .edgePath path, .flowchart-link { stroke-width: 1.4px; }
  .edgeLabel, .edgeLabel p { font-size: 11.5px; margin: 0; color: #78716c; }
  .edgeLabel .labelBkg, .edgeLabel rect { background: #ffffff; fill: #ffffff; }
  .cluster rect { rx: 8px; ry: 8px; stroke-width: 1px; }
  .cluster-label .nodeLabel { font-size: 11.5px; letter-spacing: 0.04em; color: #78716c; }
  .actor { stroke-width: 1px; }
  /* 便签默认直角，跟节点圆角保持一致 */
  .note rect, .note polygon, rect.note { rx: 6px; ry: 6px; }
  /* mermaid 默认给扇区 0.7 透明度，灰阶本身就淡，叠上去几乎与白底重合 */
  .pieCircle { opacity: 1; }
`

/** startOnLoad 必须关掉，否则 mermaid 会自己扫 body 抢渲染 */
const CONFIG = {
  startOnLoad: false,
  securityLevel: 'strict',
  theme: 'base',
  fontFamily: FONT_FAMILY,
  /**
   * 全局 fontSize 必须显式给：时序图的 setConf 会用它强行覆盖
   * actorFontSize / noteFontSize / messageFontSize，不设就是默认 16px，
   * 而且会写成内联 style——themeCSS 压不住。
   */
  fontSize: 13,
  themeVariables: THEME_VARIABLES,
  themeCSS: THEME_CSS,
  flowchart: {
    useMaxWidth: true,
    htmlLabels: true,
    curve: 'basis',
    nodeSpacing: 40,
    rankSpacing: 48,
    padding: 14
  },
  sequence: {
    useMaxWidth: true,
    mirrorActors: false,
    actorMargin: 50,
    messageMargin: 32,
    boxMargin: 8,
    diagramMarginX: 12,
    diagramMarginY: 16,
    wrap: true
  },
  gantt: { useMaxWidth: true },
  er: { useMaxWidth: true },
  journey: { useMaxWidth: true }
}

const SELECTOR = '.md-code[data-lang="mermaid"]'

let mermaidPromise = null
let seq = 0
let lastError = ''

function getMermaid() {
  if (!mermaidPromise) {
    mermaidPromise = import('mermaid')
      .then(({ default: mermaid }) => {
        mermaid.initialize(CONFIG)
        return mermaid
      })
      .catch((err) => {
        // 加载失败时允许下次重试
        mermaidPromise = null
        throw err
      })
  }
  return mermaidPromise
}

/** 解析失败提示，挂在代码块后面（mermaid 的原始报错是多行长文本，只留首行） */
function buildError(message) {
  const firstLine = String(message || '语法错误')
    .split('\n')[0]
    .trim()
    .slice(0, 120)

  const box = document.createElement('p')
  box.className = 'md-mermaid__error'
  box.textContent = `mermaid 解析失败：${firstLine}`
  return box
}

/** mermaid 出错时会在 body 里残留临时节点，顺手清掉 */
function removeOrphan(id) {
  document.getElementById(id)?.remove()
  document.getElementById(`d${id}`)?.remove()
}

/** 卡片顶部工具条：左侧类型标签，右侧复制源码（与代码块 .md-code__bar 交互对齐） */
function buildBar(code) {
  const bar = document.createElement('div')
  bar.className = 'md-mermaid__bar'

  const label = document.createElement('span')
  label.className = 'md-mermaid__label'
  label.textContent = 'MERMAID'

  const copy = document.createElement('button')
  copy.type = 'button'
  copy.className = 'md-mermaid__copy'
  copy.textContent = '复制源码'
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code)
      copy.textContent = '已复制'
      copy.classList.add('is-done')
    } catch {
      copy.textContent = '复制失败'
    }
    setTimeout(() => {
      copy.textContent = '复制源码'
      copy.classList.remove('is-done')
    }, 1500)
  })

  bar.append(label, copy)
  return bar
}

/** 点击图表 → 新标签页看大图（包一层白底居中页，比裸 SVG 更像“看图”） */
function openInNewTab(svgEl) {
  const clone = svgEl.cloneNode(true)
  const box = svgEl.viewBox?.baseVal
  const width = box?.width || svgEl.getBoundingClientRect().width || 960
  const height = box?.height || svgEl.getBoundingClientRect().height || 540

  // mermaid 导出的是 width=100% + max-width，独立页里需要给回原始尺寸
  clone.setAttribute('width', String(Math.round(width)))
  clone.setAttribute('height', String(Math.round(height)))
  clone.removeAttribute('style')

  const xml = new XMLSerializer().serializeToString(clone)
  const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>mermaid 图表</title>
<style>
  html, body { height: 100%; margin: 0; background: #fff; }
  body { display: flex; align-items: center; justify-content: center; padding: 24px; box-sizing: border-box; }
  svg { max-width: 100%; max-height: 100%; height: auto; }
</style></head>
<body>${xml}</body></html>`

  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }))
  window.open(url, '_blank', 'noopener')
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

/**
 * 把 rootEl 内所有 ```mermaid 代码块替换成渲染好的 SVG
 * 幂等：已处理过的节点会跳过
 * @param {HTMLElement} rootEl
 */
export async function renderMermaidAll(rootEl) {
  if (!rootEl) return

  const blocks = Array.from(rootEl.querySelectorAll(SELECTOR)).filter(
    (block) => block.dataset.mermaidRendered !== 'true'
  )
  if (!blocks.length) return

  let mermaid
  try {
    mermaid = await getMermaid()
  } catch (err) {
    console.warn('[markdown] mermaid 加载失败，图表保留为源码', err)
    return
  }

  for (const block of blocks) {
    // 等待加载期间组件可能已卸载 / 被新的 v-html 顶掉
    if (!block.isConnected) continue

    const codeEl = block.querySelector('code')
    const code = codeEl ? codeEl.textContent : ''
    block.dataset.mermaidRendered = 'true'
    if (!code.trim()) continue

    // 同页多图必须用不同 id，否则内部 <style> 会互相覆盖
    const id = `md-mermaid-${Date.now().toString(36)}-${seq++}`

    try {
      const { svg, bindFunctions } = await mermaid.render(id, code)

      // 结构：卡片 > 工具条 + 可横向滚动的画布，避免宽图把工具条一起滚走
      const canvas = document.createElement('div')
      canvas.className = 'md-mermaid__canvas'
      canvas.innerHTML = svg

      block.classList.add('md-code--mermaid')
      block.replaceChildren(buildBar(code), canvas)
      bindFunctions?.(canvas)

      const svgEl = canvas.querySelector('svg')
      if (svgEl) {
        svgEl.setAttribute('aria-label', '点击查看原图')
        svgEl.addEventListener('click', () => openInNewTab(svgEl))
      }
    } catch (err) {
      removeOrphan(id)
      // 失败时也切到浅色卡片，避免出现「深色代码壳 + 白底提示」的断层
      block.classList.add('md-code--mermaid', 'md-code--mermaid-error')
      const message = err?.message || '语法错误'
      block.insertAdjacentElement('afterend', buildError(message))
      // 编辑预览是逐字符触发的，同样的错误只警告一次
      if (message !== lastError) {
        lastError = message
        console.warn('[markdown] mermaid 图表解析失败', err)
      }
    }
  }
}
