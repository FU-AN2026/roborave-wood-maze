const form = document.querySelector('#settings')
const status = document.querySelector('#result')
const draw = document.querySelector('#open-comparison')
const mapSection = document.querySelector('#current-map')
const svg = mapSection.querySelector('svg')
const index = window.practiceIndex
const svgNamespace = 'http://www.w3.org/2000/svg'
let available = []
let pending
let serial = 0

function invalidate() {
  available = []
  pending = null
  draw.disabled = true
  mapSection.hidden = true
}

form.addEventListener('input', () => {
  invalidate()
  status.textContent = ''
})

form.addEventListener('submit', event => {
  event.preventDefault()
  invalidate()
  const read = names => names.map(name => form.elements.namedItem(name).valueAsNumber)
  const stock = read(['board46', 'board76', 'board134'])
  const turns = read(['turn45', 'turn90', 'turn135'])
  const sum = values => values.reduce((total, value) => total + value, 0)
  if (!index) {
    status.textContent = '無法讀取練習池索引。請確認網站資料已完整載入。'
    return
  }
  if ([...stock, ...turns].some(value => !Number.isSafeInteger(value) || value < 0)) {
    status.textContent = '各欄請填 0 或正整數。'
    return
  }
  if (sum(turns) !== 3) {
    status.textContent = '三種轉角合計須為三次。'
    return
  }
  if (sum(stock) < 4) {
    status.textContent = '庫存加起來至少需要四塊板。'
    return
  }
  const angleKey = ',' + turns.join(',')
  available = Object.entries(index).flatMap(([key, ids]) => {
    if (!key.endsWith(angleKey)) return []
    const required = key.split(',', 3).map(Number)
    return required.every((count, i) => count <= stock[i]) ? ids : []
  })
  draw.disabled = !available.length
  status.textContent = available.length ? '可抽 ' + available.length + ' 張' : '目前沒有符合庫存與角度條件的練習圖。'
})

draw.addEventListener('click', () => {
  if (!available.length || pending) return
  const id = available[Math.floor(Math.random() * available.length)]
  const script = document.createElement('script')
  const request = { id, serial: String(++serial) }
  pending = request
  script.dataset.request = request.serial
  script.src = './maps/' + id + '.js'
  draw.disabled = true
  status.textContent = '載入本次地圖…'
  const finish = () => {
    script.remove()
    if (pending !== request) return
    pending = null
    draw.disabled = !available.length
    status.textContent = '無法載入本次地圖，請再試一次。'
  }
  script.onload = finish
  script.onerror = finish
  document.head.append(script)
})

window.receivePracticeMap = map => {
  if (!pending || map.id !== pending.id || document.currentScript?.dataset.request !== pending.serial) return
  renderMap(map)
  pending = null
  draw.disabled = !available.length
  status.textContent = '可抽 ' + available.length + ' 張'
}

function renderMap(map) {
  const points = map.pieces.flatMap(piece => piece.coords)
  const xs = points.map(([x]) => x)
  const ys = points.map(([, y]) => y)
  const padding = 24
  const minX = Math.min(...xs) - padding
  const minY = Math.min(...ys) - padding
  svg.setAttribute('viewBox', [minX, minY, Math.max(...xs) + padding - minX, Math.max(...ys) + padding - minY].join(' '))
  svg.replaceChildren()
  const add = (tag, attrs, label) => {
    const element = document.createElementNS(svgNamespace, tag)
    for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value)
    if (label) element.textContent = label
    svg.append(element)
  }
  const boards = map.pieces.filter(piece => piece.kind === 'b')
  const midpoint = (a, b) => a.map((value, axis) => (value + b[axis]) / 2)
  map.pieces.forEach(piece => add('polygon', {
    points: piece.coords.map(point => point.join(',')).join(' '),
    class: piece.kind === 'b' ? 'map-board' : 'map-connector',
  }))
  boards.forEach(({ coords }, i) => {
    const [x, y] = midpoint(coords[0], coords[2])
    add('text', { x, y, class: 'map-label' }, (i + 1) + ' · ' + map.boards[i])
  })
  const first = boards[0].coords
  const last = boards.at(-1).coords
  for (const [coords, start] of [[first, true], [last, false]]) {
    const entry = midpoint(coords[0], coords[3])
    const exit = midpoint(coords[1], coords[2])
    const end = start ? entry : exit
    const inside = start ? exit : entry
    const length = Math.hypot(end[0] - inside[0], end[1] - inside[1])
    const [x, y] = end.map((value, axis) => value + (value - inside[axis]) / length * 11)
    add('circle', { cx: end[0], cy: end[1], r: 1.4, class: 'map-end' })
    add('text', { x, y, class: 'map-label map-end' }, start ? '起點' : '終點')
  }
  mapSection.dataset.map = map.id
  mapSection.querySelector('p').textContent = map.id + '｜板長（公分）' + map.boards.join(' → ') +
    '｜轉向 ' + map.turns.map(turn => turn.direction + '轉 ' + turn.angle + '°').join(' → ')
  mapSection.hidden = false
  mapSection.focus()
}
