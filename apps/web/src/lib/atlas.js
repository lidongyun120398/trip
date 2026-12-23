export function mountAtlas(geometry, openGuide) {
  const { GUIDE_GEO, MAP_PLACES, CITY_LINES, ZHANGZHOU_DISTRICTS, ZHANGZHOU_SHAPES } = geometry;
  const events = new AbortController();
  const on = (event, callback, options) => atlas.addEventListener(event, callback, { ...options, signal: events.signal });
  const atlas = document.getElementById('china-map');
  const world = document.getElementById('map-world');
  const provinceLayer = document.getElementById('province-layer');
  const labelLayer = document.getElementById('map-labels');
  const cityPath = document.getElementById('zhangzhou-region');
  const districts = document.getElementById('district-layer');
  const reset = document.getElementById('map-origin');
  const guide = GUIDE_GEO.zhangzhou.properties;
  const provinceFeatures = GUIDE_GEO.china.features.filter(feature => feature.properties.name);
  const radians = Math.PI / 180;
  const cone = (Math.sin(25 * radians) + Math.sin(47 * radians)) / 2;
  const constant = Math.cos(25 * radians) ** 2 + 2 * cone * Math.sin(25 * radians);
  const cityProvinces = new Set(MAP_PLACES.map(([code]) => Math.floor(code / 10000) * 10000));

  function project([longitude, latitude]) {
    const angle = (longitude - 105) * radians * cone;
    const radius = Math.sqrt(constant - 2 * cone * Math.sin(latitude * radians)) / cone;
    return [radius * Math.sin(angle) * 1540, radius * Math.cos(angle) * 1520];
  }

  function ringPath(ring) {
    return 'M' + ring.map(point => project(point).map(value => value.toFixed(2)).join(',')).join('L') + 'Z';
  }

  function areas(feature) {
    return feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates;
  }

  function boundaryPath(lines) {
    return lines.map(line => 'M' + line.map(point => project(point).map(value => value.toFixed(2)).join(',')).join('L')).join('');
  }

  function addName(code, text, coordinates, className) {
    const node = document.createElementNS(atlas.namespaceURI, 'text');
    node.setAttribute('class', className);
    node.textContent = text;
    const position = project(coordinates);
    return {code, name: text, node, position};
  }

  const provinceNames = [];
  const islandShapes = [];
  for (const feature of provinceFeatures) {
    const {name, adcode, centroid, center} = feature.properties;
    const pieces = areas(feature);
    const isIsland = area => adcode === 460000 && area[0][0][1] < 18;
    islandShapes.push(...pieces.filter(isIsland));
    const outline = document.createElementNS(atlas.namespaceURI, 'path');
    outline.setAttribute('d', pieces.filter(area => !isIsland(area)).map(area => area.map(ringPath).join('')).join(''));
    outline.setAttribute('role', 'button');
    outline.setAttribute('tabindex', '0');
    outline.setAttribute('aria-label', '查看' + name + '内的城市');
    outline.dataset.province = name;
    outline.dataset.code = String(adcode);
    provinceLayer.append(outline);
    provinceNames.push(addName(adcode, name.replace(/(壮族|回族|维吾尔)?自治区$|特别行政区$|[省市]$/, ''), centroid || center, 'province-name'));
  }

  const outer = document.getElementById('city-boundaries');
  outer.setAttribute('d', boundaryPath(CITY_LINES));
  const municipality = document.getElementById('sea-layer');
  municipality.innerHTML = islandShapes.flatMap(polygon => polygon.map(ringPath)).map(path => '<path d="' + path + '"/>').join('');
  const provinceBounds = provinceLayer.getBBox();
  const islandsBounds = municipality.getBBox();
  if (islandsBounds.height) {
    const scale = provinceBounds.height * .29 / islandsBounds.height;
    municipality.setAttribute('transform', 'translate(' + (provinceBounds.x + provinceBounds.width * .88) + ' ' + (provinceBounds.y + provinceBounds.height * .69) + ') scale(' + scale + ') translate(' + -islandsBounds.x + ' ' + -islandsBounds.y + ')');
  }

  const cityNames = MAP_PLACES.filter(([code]) => code !== guide.adcode).map(([code, name, coordinates]) => addName(code, name.replace(/市$/, ''), coordinates, 'city-name'));
  cityNames.push(...provinceNames.filter(place => !cityProvinces.has(place.code)));
  const destination = addName(guide.adcode, guide.name.replace(/市$/, ''), guide.centroid, 'guide-name');
  destination.node.dataset.guide = 'true';
  const districtNames = ZHANGZHOU_DISTRICTS.map(([code, name, coordinates]) => addName(code, name, coordinates, 'district-name'));
  for (const [code, name, polygons] of ZHANGZHOU_SHAPES) {
    const region = document.createElementNS(atlas.namespaceURI, 'path');
    region.setAttribute('d', polygons.flatMap(polygon => polygon.map(ringPath)).join(''));
    region.dataset.district = name;
    region.dataset.code = code;
    region.setAttribute('aria-hidden', 'true');
    districts.append(region);
  }
  if (openGuide) cityPath.setAttribute('d', areas(GUIDE_GEO.zhangzhou).flatMap(polygon => polygon.map(ringPath)).join(''));
  const home = {x: provinceBounds.x + provinceBounds.width / 2, y: provinceBounds.y + provinceBounds.height / 2, scale: 1};
  let view = {...home};
  let zoomed = null;
  let unitsPerPixel = 1;
  let highlighted = 0;
  let animationFrame;
  let drag;
  let visible = new Set();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function drawLabels() {
    const factor = view.scale / unitsPerPixel;
    const width = atlas.clientWidth / 2;
    const height = atlas.clientHeight / 2;
    const selectedCode = Number(zoomed?.dataset.code);
    const showCities = view.scale > home.scale && (Boolean(selectedCode) || view.scale >= 2.35);
    const cityBounds = showCities && cityPath.getBoundingClientRect();
    const showDistricts = openGuide && showCities && cityBounds.width >= 84 && cityBounds.height >= 44;
    const showDistrictNames = showDistricts && cityBounds.width >= 220;
    atlas.classList.toggle('show-cities', showCities);
    atlas.classList.toggle('show-districts', showDistricts);
    atlas.classList.toggle('has-province', Boolean(selectedCode));
    const current = new Set();
    const occupied = [];
    const font = width < 320 ? 11 : width < 600 ? 12 : 14;

    function place(item, size) {
      if (!item || current.has(item.node)) return;
      const x = (item.position[0] - view.x) * factor;
      const y = (item.position[1] - view.y) * factor;
      const textWidth = item.name.length * size * 1.06;
      const textHeight = size * 1.4;
      if (Math.abs(x) + textWidth / 2 >= width - 5 || Math.abs(y) + textHeight / 2 >= height - 5) return;
      if (x - textWidth / 2 < -width + 120 && y < -height + (reset.hidden ? 76 : 128)) return;
      if (x + textWidth / 2 > width - 82 && y > height - 175) return;
      if (occupied.some(other => Math.abs(x - other.x) < (textWidth + other.width) / 2 + 8 && Math.abs(y - other.y) < (textHeight + other.height) / 2 + 4)) return;
      occupied.push({x, y, width: textWidth, height: textHeight});
      item.node.setAttribute('x', x.toFixed(1));
      item.node.setAttribute('y', y.toFixed(1));
      item.node.setAttribute('font-size', size);
      if (!item.node.isConnected) labelLayer.append(item.node);
      current.add(item.node);
    }

    if (showDistricts) {
      const hoveredDistrict = districtNames.find(item => item.code === highlighted);
      place(hoveredDistrict, font);
      if (showDistrictNames) {
        for (const item of districtNames) place(item, cityBounds.width < 400 ? 11 : font);
      } else if (!hoveredDistrict) place(destination, font + 3);
    }
    if (showCities) {
      for (const item of cityNames) {
        if (!selectedCode || Math.floor(item.code / 10000) * 10000 === selectedCode) place(item, font);
      }
    } else {
      place(provinceNames.find(item => item.code === highlighted), font);
      place(provinceNames.find(item => item.code === guide.parent.adcode), font);
      for (const item of provinceNames) place(item, font);
    }
    for (const node of visible) if (!current.has(node)) node.remove();
    visible = current;
  }

  function paint() {
    world.setAttribute('transform', 'translate(' + home.x + ' ' + home.y + ') scale(' + view.scale + ') translate(' + -view.x + ' ' + -view.y + ')');
    labelLayer.setAttribute('transform', 'translate(' + home.x + ' ' + home.y + ') scale(' + unitsPerPixel + ')');
    drawLabels();
  }

  function limit(target) {
    const extent = (1 - 1 / target.scale) * .59;
    const bound = (value, center, size) => Math.max(center - size * extent, Math.min(center + size * extent, value));
    return {x: bound(target.x, home.x, provinceBounds.width), y: bound(target.y, home.y, provinceBounds.height), scale: target.scale};
  }

  function changeView(target, animate = true) {
    cancelAnimationFrame(animationFrame);
    target = limit(target);
    if (target.scale <= 1) zoomed = null;
    reset.hidden = target.scale <= 1;
    for (const outline of provinceLayer.children) outline.classList.toggle('selected', outline === zoomed);
    document.querySelector('[data-zoom="out"]').disabled = target.scale <= 1;
    document.querySelector('[data-zoom="in"]').disabled = target.scale >= 52;
    const start = view;
    const started = performance.now();
    const tick = now => {
      const progress = reducedMotion.matches || !animate ? 1 : Math.min(1, Math.max(0, (now - started) / 420));
      const eased = 1 - (1 - progress) ** 4;
      view = {x: start.x + (target.x - start.x) * eased, y: start.y + (target.y - start.y) * eased, scale: start.scale + (target.scale - start.scale) * eased};
      paint();
      if (progress < 1) animationFrame = requestAnimationFrame(tick);
    };
    tick(started);
  }

  function resize() {
    if (!atlas.clientWidth || !atlas.clientHeight) return;
    unitsPerPixel = Math.max(provinceBounds.width / atlas.clientWidth, provinceBounds.height / atlas.clientHeight) * 1.1;
    atlas.setAttribute('viewBox', [home.x - atlas.clientWidth * unitsPerPixel / 2, home.y - atlas.clientHeight * unitsPerPixel / 2, atlas.clientWidth * unitsPerPixel, atlas.clientHeight * unitsPerPixel].join(' '));
    paint();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(atlas);
  resize();
  changeView(home, false);

  function pointer(event) {
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(atlas.getScreenCTM().inverse());
  }
  function zoom(factor, point = home, animate = true) {
    const scale = Math.max(1, Math.min(52, view.scale * factor));
    const delta = 1 / view.scale - 1 / scale;
    changeView({x: view.x + (point.x - home.x) * delta, y: view.y + (point.y - home.y) * delta, scale}, animate);
  }
  function fit(target) {
    const box = target.getBBox();
    const scale = Math.min(52, .82 * unitsPerPixel * Math.min(atlas.clientWidth / box.width, atlas.clientHeight / box.height));
    changeView({x: box.x + box.width / 2, y: box.y + box.height / 2, scale});
  }
  function activate(target) {
    if (target === cityPath || target.dataset.guide) {
      openGuide?.();
      return;
    }
    if (!target.dataset.province) return;
    zoomed = target;
    fit(target);
  }
  on('pointerover', event => {
    const code = Number(event.target.dataset.code) || 0;
    if (code === highlighted) return;
    highlighted = code;
    drawLabels();
  });
  on('pointerleave', () => {
    highlighted = 0;
    drawLabels();
  });
  on('focusin', event => {
    highlighted = Number(event.target.dataset.code) || 0;
    drawLabels();
  });
  on('click', event => {
    if (drag?.moved && event.detail) return;
    if (event.target === cityPath) activate(cityPath);
    else activate(event.target);
  });
  on('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      activate(event.target);
    }
    if (event.key === 'Escape') changeView(home);
  });
  on('wheel', event => {
    event.preventDefault();
    zoomed = null;
    zoom(Math.exp(-event.deltaY * .002), pointer(event), false);
  }, {passive: false});
  on('pointerdown', event => {
    if (!event.isPrimary) return;
    drag = {point: pointer(event), view: {...view}, moved: false, id: event.pointerId};
  });
  on('pointermove', event => {
    if (!event.buttons || !drag || drag.id !== event.pointerId || view.scale === 1) return;
    const point = pointer(event);
    const dx = (point.x - drag.point.x) / view.scale;
    const dy = (point.y - drag.point.y) / view.scale;
    if (!drag.moved && Math.hypot(dx, dy) * view.scale < 6) return;
    if (!drag.moved) atlas.setPointerCapture(event.pointerId);
    drag.moved = true;
    zoomed = null;
    changeView({...view, x: drag.view.x - dx, y: drag.view.y - dy}, false);
  });
  document.querySelectorAll('[data-zoom]').forEach(button => {
    button.onclick = () => {
      if (button.dataset.zoom === 'reset') return changeView(home);
      const zoomIn = button.dataset.zoom === 'in';
      if (openGuide && zoomIn && Number(zoomed?.dataset.code) === guide.parent.adcode) {
        zoomed = null;
        return fit(cityPath);
      }
      zoomed = null;
      zoom(zoomIn ? 1.55 : 1 / 1.55);
    };
  });
  return () => {
    observer.disconnect();
    events.abort();
    cancelAnimationFrame(animationFrame);
    for (const layer of [provinceLayer, districts, labelLayer, municipality]) layer.replaceChildren();
    document.querySelectorAll('[data-zoom]').forEach(button => { button.onclick = null; });
  };
}
