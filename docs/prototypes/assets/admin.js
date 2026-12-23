window.setupAdmin = function setupAdmin(api) {
  const { entries, types, districts, statuses, escape } = api;
  const items = document.getElementById("admin-items");
  const list = document.getElementById("admin-store-list");
  const add = items.querySelector('[data-action="add-item"]');
  const categories = document.getElementById("admin-categories");
  const cover = document.querySelector("#admin-types .admin-subsection");
  const dialog = document.createElement("dialog");
  dialog.className = "admin-dialog";
  dialog.setAttribute("aria-labelledby", "admin-dialog-title");
  document.body.append(dialog);

  function option(value, label, selected) {
    return `<option value="${escape(value)}"${value === selected ? " selected" : ""}>${escape(label)}</option>`;
  }

  function options(values, selected) {
    return values.map(value => option(value, value, selected)).join("");
  }

  function statusOptions(selected) {
    return Object.entries(statuses).map(([value, label]) => option(value, label, selected)).join("");
  }

  list.insertAdjacentHTML("beforebegin", `
    <label class="select-wrap"><span class="visually-hidden">筛选事项类型</span>
      <select id="admin-type-filter"><option value="">全部类型</option>${options(types)}</select>
    </label>`);
  const filter = items.querySelector("#admin-type-filter");

  function renderList() {
    const visible = entries.filter(entry => !filter.value || entry.type === filter.value);
    list.innerHTML = visible.map(entry => `
      <div class="admin-store-row" data-id="${escape(entry.id)}">
        <div><strong>${escape(entry.name)}</strong>
          <p>${escape(entry.type)} · ${escape(entry.category)} · ${escape(entry.location || "待核")}</p>
        </div>
        <select aria-label="${escape(entry.name)}的行程状态">${statusOptions(entry.status)}</select>
        <button class="text-button" type="button" aria-label="编辑${escape(entry.name)}">编辑</button>
      </div>`).join("") || '<p class="empty-inline">暂无事项，可通过“添加事项”录入。</p>';
  }

  function bindPhoto(section, source, alt, change) {
    const input = section.querySelector('input[type="file"]');
    const remove = section.querySelector(".text-button");
    input.hidden = false;
    input.classList.add("visually-hidden");

    function preview(url) {
      section.querySelector("img")?.remove();
      remove.hidden = !url;
      if (!url) return;
      const image = new Image();
      image.className = "admin-photo";
      image.alt = alt;
      image.src = url;
      input.parentElement.before(image);
    }

    preview(source);
    input.onchange = () => {
      const file = input.files[0];
      input.value = "";
      if (!file || !api.isAdmin() || !api.canEdit()) return;
      if (!file.type.startsWith("image/")) return api.notify("请选择图片文件");
      const url = URL.createObjectURL(file);
      preview(url);
      change(url);
    };
    remove.onclick = () => {
      if (!api.isAdmin() || !api.canEdit()) return;
      preview("");
      change("");
    };
  }

  function render() {
    const editable = api.canEdit();
    add.hidden = filter.parentElement.hidden = !editable;
    cover.hidden = !editable || !api.isAdmin();
    if (!editable) {
      list.replaceChildren();
      categories.replaceChildren();
      return;
    }
    renderList();
    categories.innerHTML = types.map(type => {
      const count = entries.filter(entry => entry.type === type).length;
      return `<div class="admin-category-row">
        <strong>${escape(type)}</strong><span>${count ? count + " 项" : "暂无事项，访客不可见"}</span>
        <button type="button" class="secondary-button" data-type="${escape(type)}">添加${escape(type)}</button>
      </div>`;
    }).join("");
    if (!cover.hidden) {
      bindPhoto(cover, api.getCover(), "漳州城市实景图", url => {
        const previous = api.getCover();
        api.setCover(url);
        if (previous) URL.revokeObjectURL(previous);
        api.refresh();
        api.notify(url ? "已更新城市照片" : "已移除城市照片");
      });
    }
  }

  function edit(id, type = "餐饮") {
    if (!api.canEdit() || dialog.open) return;
    const entry = id === null
      ? { type, status: "considering", mentions: 0, parts: [0, 0, 0] }
      : entries.find(item => item.id === id);
    if (!entry) return api.notify("找不到该事项，请刷新清单后重试");

    dialog.innerHTML = `
      <form class="admin-form">
        <h2 id="admin-dialog-title">${id === null ? "添加事项" : "编辑事项"}</h2>
        <label class="field-label">事项名称<input name="name" value="${escape(entry.name || "")}" required pattern=".*\\S.*" title="请输入事项名称" autofocus></label>
        <label class="field-label">类型<select name="type">${options(types, entry.type)}</select></label>
        <label class="field-label">分类<input name="category" value="${escape(entry.category || "")}" placeholder="未分类"></label>
        <label class="field-label">推荐菜品或事项说明（选填）<textarea name="dishes">${escape(entry.dishes || "")}</textarea></label>
        <label class="field-label">位置或备注<input name="location" value="${escape(entry.location || "")}" placeholder="待核"></label>
        <label class="field-label">区县（选填）<select name="district"><option value="">暂不指定</option>${options(districts, entry.district)}</select></label>
        <label class="field-label">行程状态<select name="status">${statusOptions(entry.status)}</select></label>
        ${api.isAdmin() ? `<div class="admin-subsection">
          <label class="secondary-button upload-button">选择事项照片（选填）<input type="file" accept="image/*"></label>
          <button type="button" class="text-button">移除照片</button>
        </div>` : ""}
        <div class="admin-form-actions">
          <button type="button" class="secondary-button" data-cancel>取消</button>
          <button type="submit" class="primary-button">保存事项</button>
        </div>
      </form>`;

    let photo = entry.photo;
    const photos = dialog.querySelector(".admin-subsection");
    function discardDraft() {
      if (photo && photo !== entry.photo) URL.revokeObjectURL(photo);
    }
    if (photos) bindPhoto(photos, photo, "事项照片预览", url => {
      discardDraft();
      photo = url;
    });
    dialog.onclose = () => {
      discardDraft();
      dialog.replaceChildren();
    };
    dialog.querySelector("[data-cancel]").onclick = () => dialog.close();
    dialog.querySelector("form").onsubmit = event => {
      event.preventDefault();
      if (!api.canEdit()) return dialog.close();
      const fields = new FormData(event.currentTarget);
      const value = key => fields.get(key).trim();
      Object.assign(entry, {
        name: value("name"), type: value("type"), category: value("category") || "未分类",
        dishes: value("dishes"), location: value("location") || "待核",
        district: value("district"), status: value("status")
      });
      if (api.isAdmin() && photo !== entry.photo) {
        if (entry.photo) URL.revokeObjectURL(entry.photo);
        entry.photo = photo;
      }
      if (id === null) {
        entry.id = `item-${Date.now()}`;
        entries.unshift(entry);
      }
      if (filter.value) filter.value = entry.type;
      dialog.close();
      api.refresh();
      api.notify(id === null ? "已添加事项" : "已保存事项");
    };
    dialog.showModal();
  }

  filter.onchange = renderList;
  add.onclick = () => edit(null, filter.value || "餐饮");
  categories.onclick = event => {
    const button = event.target.closest("button[data-type]");
    if (button) edit(null, button.dataset.type);
  };
  list.onclick = event => {
    const button = event.target.closest("button");
    if (button) edit(button.closest("[data-id]").dataset.id);
  };
  list.onchange = event => {
    const row = event.target.closest("[data-id]");
    const entry = entries.find(item => item.id === row?.dataset.id);
    if (!entry || !api.canEdit()) return;
    entry.status = event.target.value;
    api.refresh();
    api.notify("已更新行程状态");
  };

  return { render, edit };
};
