/** @type {HTMLCanvasElement | null} */
const canvas = document.getElementById('bubleCanvas');
const ctx = canvas.getContext('2d');

const radius = 40;

// Store the latest mouse position relative to the canvas
const mouse = { x: 0, y: 0, isOverCanvas: false };

/**
 * @typedef {Object} Bubble
 * @property {number} x
 * @property {number} y
 * @property {number} [radius]
 * @property {string} text
 * @property {string} fillColor
 * @property {boolean} selected
 * @property {Bubble[]} parents
 * @property {Bubble[]} childs
 * @property {Image | null} [image]
 */

/** @type {Bubble[]} */
let bubbles = [
  { x: 130, y: 200, text: "Kingdom", fillColor: '#e74c3c', selected: false, parents: [] , childs: [] },
  { x: 270, y: 200, text: "Jehovah", fillColor: '#2ecc71', selected: false, parents: [] , childs: [] },
];

/** @type {typeof bubbles} */
const selectedBubbles = [];

/** @type {Bubble | null} */
let linkingChildBubble = null;

/**
 * @typedef {Object} Image
 * @property {string} name
 * @property {HTMLImageElement} data
 * @property {number} proportion
 */

/** @type {Image[]} */
let images = [];

const bottomPanel = document.getElementById('bottomPanel');

/**
 * Renders all loaded items from `images` as thumbnails inside #bottomPanel.
 */
function renderBottomPanel() {
  if (!bottomPanel) return;
  bottomPanel.innerHTML = '';

  if (images.length === 0) {
    const emptyMsg = document.createElement('span');
    emptyMsg.className = 'bottom-panel-empty';
    emptyMsg.textContent = 'No images loaded yet.';
    bottomPanel.appendChild(emptyMsg);
    return;
  }

  images.forEach((imgItem) => {
    const card = document.createElement('div');
    card.className = 'image-thumb-card';
    card.title = `${imgItem.name} (ratio: ${imgItem.proportion.toFixed(2)})`;

    const thumb = document.createElement('img');
    thumb.src = imgItem.data.src;
    thumb.alt = imgItem.name;

    const label = document.createElement('span');
    label.textContent = imgItem.name;

    card.appendChild(thumb);
    card.appendChild(label);
    bottomPanel.appendChild(card);
  });
}

/**
 * Decodes a File into an HTMLImageElement and computes its width/height proportion.
 * @param {File} file
 * @returns {Promise<Image>}
 */
function readImageFile(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();

    img.onload = () => {
      const proportion = img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 1;
      resolve({
        name: file.name,
        data: img,
        proportion,
      });
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Failed to load image: ${file.name}`));
    };

    img.src = objectUrl;
  });
}

/**
 * Prompts the user to select multiple image files, appends them to `images`,
 * and refreshes #bottomPanel.
 */
async function loadImages() {
  /** @type {File[]} */
  let files = [];

  if ('showOpenFilePicker' in window) {
    try {
      const handles = await /** @type {any} */ (window).showOpenFilePicker({
        multiple: true,
        types: [
          {
            description: 'Image Files',
            accept: {
              'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg'],
            },
          },
        ],
      });
      files = await Promise.all(handles.map((/** @type {any} */ h) => h.getFile()));
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      throw err;
    }
  } else {
    files = await new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.multiple = true;
      input.addEventListener('change', () => {
        resolve(input.files ? Array.from(input.files) : []);
      });
      input.click();
    });
  }

  if (files.length === 0) return;

  const loadedItems = await Promise.all(files.map(readImageFile));
  images.push(...loadedItems);
  renderBottomPanel();
}

const loadImagesBtn = document.getElementById('loadImagesBtn');
loadImagesBtn?.addEventListener('click', () => {
  loadImages();
});

/**
 * Links parentBubble and childBubble bidirectionally if not already connected.
 * @param {Bubble} childBubble
 * @param {Bubble} parentBubble
 */
function addParentLink(childBubble, parentBubble) {
  if (childBubble === parentBubble) return; // Prevent self-loop
  if (childBubble.parents.includes(parentBubble)) return; // Prevent duplicate edge

  childBubble.parents.push(parentBubble);
  parentBubble.childs.push(childBubble);
}

/**
 * Helper to select a single bubble (or pass null to deselect all)
 * @param {Bubble | null} targetBubble
 */
function setSelectedBubble(targetBubble) {
  // Reset all bubbles and clear the selected array
  bubbles.forEach((b) => {
    b.selected = false;
  });
  selectedBubbles.length = 0;

  // If a bubble was clicked, mark it selected and push to selectd
  if (targetBubble) {
    targetBubble.selected = true;
    selectedBubbles.push(targetBubble);
  }
}

/**
 * Finds the topmost bubble containing point (px, py), or null if none
 * @param {number} px
 * @param {number} py
 */
function getBubbleAt(px, py) {
  // Iterate backwards so the top-most rendered circle gets clicked first
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    const r = b.radius ?? radius;
    const dx = px - b.x;
    const dy = py - b.y;
    if (dx * dx + dy * dy <= r * r) {
      return b;
    }
  }
  return null;
}

/**
 * Draws an edge from parent center to child center
 * @param {CanvasRenderingContext2D} ctx
 * @param {Bubble | null} parent
 * @param {Bubble | null} child
 */
function drawEdge(ctx, parent, child) {
  ctx.beginPath();
  ctx.moveTo(parent.x, parent.y);
  ctx.lineTo(child.x, child.y);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#7f8c8d';
  ctx.stroke();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {Bubble} bubble
 */
function drawBubbles(ctx, { x, y, radius = 40, text, fillColor = '#e74c3c' , selected = false, image = null})
{
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = fillColor;
  ctx.fill();

  // Paint clipped image inside the bubble
  if (image && image.data)
  {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x,y,radius - 2,0,Math.PI * 2);
    ctx.clip();

    const diameter = (radius - 2) * 2;
    let drawW = diameter;
    let drawH = diameter;
    if (image.proportion >= 1)
    {
      drawW = diameter * image.proportion;
    }
    else
    {
      drawH = diameter / image.proportion;
    }
    ctx.drawImage(image.data,x - drawW / 2, y - drawH / 2, drawW, drawH);
    ctx.restore();
  }
  else
  {
    ctx.fillStyle = '#2c3e50';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx?.fillText(text, x, y, radius * 1.8);
  }
  
  // Draw a 3px stroke when selected
  if (selected)
  {
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#2c3e50'; // Change to '#f1c40f' or '#ffffff' if your canvas background is dark
    ctx.stroke();
  }
}

/**
 * Paints first edges and after bubbles.
 */
function renderAll()
{
  if (!canvas || !ctx) return;
  ctx.clearRect(0,0,canvas.width,canvas.height);

  // 1. Paint all edges FIRST (iterating through each parent's childs array)
  bubbles.forEach((parentBubble) => {
    if (Array.isArray(parentBubble.childs)) {
      parentBubble.childs.forEach((childBubble) => {
        drawEdge(ctx, parentBubble, childBubble);
      });
    }
  });

  // 1b. Draw dashed preview line when waiting for user to click a parent bubble
  if (linkingChildBubble) {
    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([6, 4]);
    ctx.moveTo(linkingChildBubble.x, linkingChildBubble.y);
    ctx.lineTo(mouse.x, mouse.y);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#3498db';
    ctx.stroke();
    ctx.restore();
  }

  // 2. Paint all bubbles ON TOP so circles occlude the edges at their boundaries
  bubbles.forEach((bubble) => drawBubbles(ctx, bubble));
}

/**
 * Spawns an inline <input> centered over a bubble to edit its label.
 * When `isNew` is true, cancelling with Escape deletes the newly created bubble.
 * @param {Bubble} targetBubble
 * @param {{ isNew?: boolean }} [options]
 */
function editBubbleLabel(targetBubble, { isNew = false } = {}) {
  if (!canvas || !targetBubble) return;

  // Cancel any active drag or parent-linking state before editing
  dragState.isDragging = false;
  linkingChildBubble = null;
  canvas.style.cursor = 'default';

  const originalText = targetBubble.text;
  targetBubble.text = ''; // Hide canvas text while typing so it doesn't overlap
  renderAll();

  const rect = canvas.getBoundingClientRect();
  const input = document.createElement('input');
  input.type = 'text';
  input.value = originalText;
  input.placeholder = 'Name...';
  input.className = 'bubble-label-input';
  input.style.left = `${rect.left + targetBubble.x}px`;
  input.style.top = `${rect.top + targetBubble.y}px`;

  document.body.appendChild(input);
  input.focus();
  if (originalText) input.select();

  let finished = false;
  const finishEditing = (save) => {
    if (finished) return;
    finished = true;

    const trimmed = input.value.trim();
    if (save && trimmed) {
      targetBubble.text = trimmed;
    } else if (!save && isNew) {
      // Cancel on a brand-new bubble: remove it and unlink from any parent
      deleteBubble(targetBubble);
    } else {
      targetBubble.text = originalText;
    }

    input.remove();
    renderAll();
  };

  input.addEventListener('keydown', (event) => {
    event.stopPropagation(); // Prevent triggering canvas shortcuts while typing
    if (event.key === 'Enter') {
      event.preventDefault();
      finishEditing(true);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      finishEditing(false);
    }
  });

  input.addEventListener('blur', () => finishEditing(true));
}

/**
 * Opens the native browser color picker to update a bubble's fillColor.
 * @param {Bubble} targetBubble
 */
function promptBubbleColor(targetBubble) {
  if (!canvas || !targetBubble) return;

  // Cancel any active drag or parent-linking state
  dragState.isDragging = false;
  linkingChildBubble = null;
  canvas.style.cursor = 'default';

  const rect = canvas.getBoundingClientRect();
  const colorInput = document.createElement('input');
  colorInput.type = 'color';
  colorInput.value = targetBubble.fillColor;
  colorInput.className = 'bubble-color-input';
  colorInput.style.left = `${rect.left + targetBubble.x}px`;
  colorInput.style.top = `${rect.top + targetBubble.y}px`;

  document.body.appendChild(colorInput);

  // Live-preview the bubble color as the user drags across the color wheel
  colorInput.addEventListener('input', () => {
    targetBubble.fillColor = colorInput.value;
    renderAll();
  });

  // Clean up the temporary input once the picker closes
  const cleanup = () => colorInput.remove();
  colorInput.addEventListener('change', cleanup);
  colorInput.addEventListener('blur', cleanup);

  // Open the native color picker dialog
  if (typeof colorInput.showPicker === 'function') {
    colorInput.showPicker();
  } else {
    colorInput.click();
  }
}

/**
 * Opens a floating popup centered on `targetBubble` showing 3 images at a time.
 * Supports ArrowUp/ArrowDown + Enter or left-click selection, and Escape to close.
 * @param {Bubble} targetBubble
 */
function promptBubbleImage(targetBubble) {
  if (!canvas || !targetBubble) return;

  if (images.length === 0) {
    alert('No images loaded yet. Click "Load Images" first.');
    return;
  }

  // Cancel any active drag or linking state
  dragState.isDragging = false;
  linkingChildBubble = null;
  canvas.style.cursor = 'default';

  const rect = canvas.getBoundingClientRect();
  const popup = document.createElement('div');
  popup.className = 'bubble-image-popup';
  popup.tabIndex = 0;
  popup.style.left = `${rect.left + targetBubble.x}px`;
  popup.style.top = `${rect.top + targetBubble.y}px`;

  // Pre-highlight currently assigned image if any, otherwise index 0
  let highlightedIndex = Math.max(
    0,
    targetBubble.image ? images.indexOf(targetBubble.image) : 0
  );

  /** @type {HTMLDivElement[]} */
  const rowElements = [];

  let closed = false;
  const closePopup = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener('pointerdown', onOutsidePointerDown, true);
    popup.remove();
  };

  /**
   * @param {number} index
   */
  const selectImageAt = (index) => {
    const chosen = images[index];
    if (chosen) {
      targetBubble.image = chosen;
      renderAll();
    }
    closePopup();
  };

  /**
   * @param {number} newIndex
   */
  const updateHighlight = (newIndex) => {
    highlightedIndex = (newIndex + images.length) % images.length;
    rowElements.forEach((row, idx) => {
      row.classList.toggle('active', idx === highlightedIndex);
    });
    rowElements[highlightedIndex]?.scrollIntoView({ block: 'nearest' });
  };

  images.forEach((imgItem, index) => {
    const row = document.createElement('div');
    row.className = 'bubble-image-option';
    if (index === highlightedIndex) row.classList.add('active');

    const thumb = document.createElement('img');
    thumb.src = imgItem.data.src;
    thumb.alt = imgItem.name;

    const label = document.createElement('span');
    label.textContent = imgItem.name;

    row.appendChild(thumb);
    row.appendChild(label);

    row.addEventListener('pointerenter', () => updateHighlight(index));
    row.addEventListener('click', (e) => {
      e.stopPropagation();
      selectImageAt(index);
    });

    rowElements.push(row);
    popup.appendChild(row);
  });

  popup.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      updateHighlight(highlightedIndex + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      updateHighlight(highlightedIndex - 1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      selectImageAt(highlightedIndex);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closePopup();
    }
  });

  /** @param {PointerEvent} event */
  const onOutsidePointerDown = (event) => {
    if (event.target instanceof Node && !popup.contains(event.target)) {
      closePopup();
    }
  };

  document.body.appendChild(popup);
  popup.focus();
  rowElements[highlightedIndex]?.scrollIntoView({ block: 'nearest' });
  document.addEventListener('pointerdown', onOutsidePointerDown, true);
}

/**
 * Creates a new bubble at (x, y), optionally links it to parentBubble,
 * and opens the inline label editor.
 * @param {number} x
 * @param {number} y
 * @param {Bubble | null} [parentBubble]
 */
function promptBubbleLabel(x, y, parentBubble = null) {
  if (!canvas) return;

  /** @type {Bubble} */
  const newBubble = {
    x,
    y,
    radius: 40,
    text: '',
    fillColor: '#3498db',
    selected: false,
    parents: [],
    childs: [],
  };

  if (parentBubble) {
    addParentLink(newBubble, parentBubble);
  }

  bubbles.push(newBubble);
  editBubbleLabel(newBubble, { isNew: true });
}

/**
 * Deletes the selected bubble, unlinks it from its parents, and orphans its children
 * @param {Bubble | null} selectedBubble
 */
function deleteBubble(selectedBubble)
{
  if (selectedBubble)
  {
    if (Array.isArray(selectedBubble.parents))
    {
      selectedBubble.parents.forEach((parent) =>
      {
        parent.childs = parent.childs.filter(child => child !== selectedBubble);
      });
    }

    if (Array.isArray(selectedBubble.childs))
    {
      selectedBubble.childs.forEach((child) =>
      {
        child.parents = child.parents.filter(parent => parent !== selectedBubble);
      });
    }

    bubbles = bubbles.filter(bubble => bubble !== selectedBubble);
    renderAll();
  }
}

// Track active drag state
const dragState = {
  isDragging: false,
  offsetX: 0,
  offsetY: 0,
};

if (canvas) {
  // Track mouse position and handle dragging
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    mouse.isOverCanvas = true;

    if (linkingChildBubble)
    {
      renderAll();
      return;
    }

    if (dragState.isDragging && selectedBubbles.length > 0) {
      const activeBubble = selectedBubbles[0];
      const r = activeBubble.radius ?? radius;

      // Update position using the initial grab offset, clamped inside canvas bounds
      activeBubble.x = Math.max(r, Math.min(canvas.width - r, mouse.x - dragState.offsetX));
      activeBubble.y = Math.max(r, Math.min(canvas.height - r, mouse.y - dragState.offsetY));

      renderAll();
    }
  });

  canvas.addEventListener('pointerleave', () => {
    mouse.isOverCanvas = false;
  });

  // Left-click selection & start drag
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return; // Only respond to left-click

    const rect = canvas.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    const clickY = event.clientY - rect.top;

    const clickedBubble = getBubbleAt(clickX, clickY);

    // If waiting to pick a parent bubble, link it and exit linking mode
    if (linkingChildBubble)
    {
      if (clickedBubble)
      {
        addParentLink(linkingChildBubble, clickedBubble);
      }

      linkingChildBubble = null;
      canvas.style.cursor = 'default';
      renderAll();
      return;
    }

    setSelectedBubble(clickedBubble);

    if (clickedBubble) {
      dragState.isDragging = true;
      dragState.offsetX = clickX - clickedBubble.x;
      dragState.offsetY = clickY - clickedBubble.y;
      canvas.style.cursor = 'grabbing';
      canvas.setPointerCapture(event.pointerId);
    }

    renderAll();
  });

  // Release button to stop dragging and leave bubble at its new position
  const stopDragging = (event) => {
    if (!dragState.isDragging) return;
    dragState.isDragging = false;
    canvas.style.cursor = 'default';
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
  };

  canvas.addEventListener('pointerup', stopDragging);
  canvas.addEventListener('pointercancel', stopDragging);

  // Double-click a bubble to edit its label
  canvas.addEventListener('dblclick', (event) => {
    const rect = canvas.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    const clickY = event.clientY - rect.top;

    const clickedBubble = getBubbleAt(clickX, clickY);
    if (clickedBubble)
    {
      setSelectedBubble(clickedBubble);
      editBubbleLabel(clickedBubble);
    }
  });
}

// Listen for the 'n': new independent bubble
// Listen for the 'c': child bubble of selected one
window.addEventListener('keydown', (event) => {
  // Ignore key presses while typing inside an <input> or <textarea>
  if (event.target instanceof HTMLInputElement ||
    event.target instanceof HTMLTextAreaElement ||
    (event.target instanceof HTMLElement && event.target.isContentEditable))
  {
    return;
  }

  if (event.ctrlKey || event.altKey || event.metaKey)
  {
    return;
  }

  const key = event.key.toLowerCase();

  if (key === 'n')
  {
    // Stop Firefox from opening the Quick Find bar at the bottom
    event.preventDefault();
    console.log(`Captured position: (${mouse.x}, ${mouse.y})`);

    if (!event.repeat && mouse.isOverCanvas)
    {
      promptBubbleLabel(mouse.x, mouse.y, null);
    }
  }
  else if (key === 'c')
  {
    event.preventDefault();
    // Keep the parent selected so you can press 'c' repeatedly to add multiple children
    if (!event.repeat && mouse.isOverCanvas && selectedBubbles.length > 0)
    {
      promptBubbleLabel(mouse.x,mouse.y,selectedBubbles[0]);
    }
  }
  else if (key === 'd')
  {
    event.preventDefault();
    if (Array.isArray(selectedBubbles))
    {
      deleteBubble(selectedBubbles[0]);
    }
  }
  else if (key === 'p')
  {
    event.preventDefault();
    if (!event.repeat && selectedBubbles.length > 0 && canvas)
    {
      linkingChildBubble = selectedBubbles[0];
      canvas.style.cursor = 'crosshair';
      renderAll();
    }
  }
  else if (key === 'i')
  {
    event.preventDefault();
    if (!event.repeat && selectedBubbles.length > 0)
    {
      promptBubbleImage(selectedBubbles[0]);
    }
  }
  else if (key === 'escape' && linkingChildBubble)
  {
    event.preventDefault();
    linkingChildBubble = null;
    if (canvas) canvas.style.cursor = 'default';
    renderAll();
  }
  else if (key === 'f2')
  {
    event.preventDefault();
    if (!event.repeat && selectedBubbles.length > 0)
    {
      editBubbleLabel(selectedBubbles[0]);
    }
  }
  else if (key === 'f3')
  {
    event.preventDefault();
    if (!event.repeat && selectedBubbles.length > 0)
    {
      promptBubbleColor(selectedBubbles[0]);
    }
  }
});

/**
 * Prompts the user for a file location and saves the `bubbles` array as JSON.
 * Uses array indices for `parent` and `childs` to avoid circular JSON references.
 */
async function saveBubblesToJson()
{
  const serializableBubbles = bubbles.map((b) => ({
    ...b,
    parents: Array.isArray(b.parents) ? b.parents.map((c) => bubbles.indexOf(c)) : [],
    childs: Array.isArray(b.childs) ? b.childs.map((c) => bubbles.indexOf(c)) : [],
  }));

  const jsonString = JSON.stringify(serializableBubbles, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json' });

  // Modern File System Access API (Chrome / Edge / Brave)
  if ('showSaveFilePicker' in window)
  {
    try
    {
      const fileHandle = await /** @type {any} */ (window).showSaveFilePicker({
        suggestedName: 'bubbles.json',
        types: [
          {
            description: 'JSON Files',
            accept: { 'application/json': ['.json'] },
          },
        ],
      });

      const writable = await fileHandle.createWritable();
      await writable.write(blob);
      await writable.close();
      return;
    } catch (err)
    {
      // User cancelled the save dialog
      if (err instanceof DOMException && err.name === 'AbortError') return;
      throw err;
    }
  }

  // Fallback for Firefox (triggers browser Save File / Download dialog)
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'bubbles.json';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/**
 * Prompts the user to pick a JSON file and reconstructs the `bubbles` array,
 * resolving saved `parents` and `childs` array indices back into object references.
 */
async function loadBubblesFromJson() {
  /** @type {string | null} */
  let jsonText = null;

  // Modern File System Access API (Chrome / Edge / Brave)
  if ('showOpenFilePicker' in window) {
    try {
      const [fileHandle] = await /** @type {any} */ (window).showOpenFilePicker({
        multiple: false,
        types: [
          {
            description: 'JSON Files',
            accept: { 'application/json': ['.json'] },
          },
        ],
      });
      const file = await fileHandle.getFile();
      jsonText = await file.text();
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      throw err;
    }
  } else {
    // Fallback for Firefox / Safari
    jsonText = await new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.addEventListener('change', async () => {
        const file = input.files?.[0];
        resolve(file ? await file.text() : null);
      });
      input.click();
    });
  }

  if (!jsonText) return;

  try {
    const parsed = JSON.parse(jsonText);
    if (!Array.isArray(parsed)) {
      throw new Error('Invalid format: expected an array of bubbles.');
    }

    // Pass 1: Create Bubble objects with empty parents/childs arrays
    /** @type {Bubble[]} */
    const restoredBubbles = parsed.map((item) => {
      const matchedImage = item.image?.name
        ? images.find((img) => img.name === item.image.name) ?? null
        : null;
      
      return {
        x: Number(item.x) || 0,
        y: Number(item.y) || 0,
        radius: item.radius ?? radius,
        text: String(item.text ?? ''),
        fillColor: String(item.fillColor ?? '#3498db'),
        selected: false,
        parents: [],
        childs: [],
        image: matchedImage,
      };
    });

    // Pass 2: Re-link object references from saved index arrays
    parsed.forEach((item, index) => {
      const current = restoredBubbles[index];

      if (Array.isArray(item.parents)) {
        current.parents = item.parents
          .map((/** @type {number} */ parentIdx) => restoredBubbles[parentIdx])
          .filter(Boolean);
      }

      if (Array.isArray(item.childs)) {
        current.childs = item.childs
          .map((/** @type {number} */ childIdx) => restoredBubbles[childIdx])
          .filter(Boolean);
      }
    });

    // Replace active state and redraw
    bubbles = restoredBubbles;
    selectedBubbles.length = 0;
    linkingChildBubble = null;
    if (canvas) canvas.style.cursor = 'default';
    renderAll();
  } catch (err) {
    console.error('Failed to load bubbles JSON:', err);
    alert('Could not load bubbles.json. Please verify the file format.');
  }
}

const loadBtn = document.getElementById('loadBtn');
loadBtn?.addEventListener('click', () => {
  loadBubblesFromJson();
});

const saveBtn = document.getElementById('saveBtn');
saveBtn?.addEventListener('click', () => {
  saveBubblesToJson();
});

// Initial draw
renderAll();
