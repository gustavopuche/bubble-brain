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
 * @param {{ x: number, y: number, radius?: number, text: string, fill?: string }} options
 */
function drawBubbles(ctx, { x, y, radius = 40, text, fillColor = '#e74c3c' , selected = false}) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = fillColor;
  ctx.fill();

  // Draw a 3px stroke when selected
  if (selected) {
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#2c3e50'; // Change to '#f1c40f' or '#ffffff' if your canvas background is dark
    ctx.stroke();
  }

  ctx.fillStyle = '#2c3e50';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx?.fillText(text, x, y, radius * 1.8);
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
 * Spawns an inline <input> centered over (x, y) and commits the text on Enter.
 * @param {number} x
 * @param {number} y
 */
function promptBubbleLabel(x, y, parentBubble = null)
{
  if (!canvas) return;

  // Add the new blue circle with empty text first so it appears immediately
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

  // Add the parentBubble to the parents array.
  // Add this child into the parent's childs array (supports multiple children per parent)
  if (parentBubble) {
    newBubble.parents.push(parentBubble);
    if (!Array.isArray(parentBubble.childs)) {
      parentBubble.childs = [];
    }
    parentBubble.childs.push(newBubble);
  }

  bubbles.push(newBubble);
  renderAll();

  // Create a floating <input> positioned over the circle's viewport coordinates
  const rect = canvas.getBoundingClientRect();
  const input = document.createElement('input');
  input.type = 'text';
  input.placeholder = 'Name...';
  input.className = 'bubble-label-input';
  input.style.left = `${rect.left + x}px`;
  input.style.top = `${rect.top + y}px`;

  document.body.appendChild(input);
  input.focus();

  let finished = false;
  const finishEditing = (save) => {
    if (finished) return;
    finished = true;

    const trimmed = input.value.trim();
    if (save && trimmed) {
      newBubble.text = trimmed;
    }
    else if (!save)
    {
      // Cancel with Escape: remove bubble and unlink from parent's childs array
      bubbles.pop();
      if (parentBubble && Array.isArray(parentBubble.childs))
      {
        parentBubble.childs = parentBubble.childs.filter((c) => c !== newBubble);
      }
    }

    input.remove();
    renderAll();
  };

  // Commit on Return (Enter) or cancel on Escape
  input.addEventListener('keydown', (event) => {
    event.stopPropagation(); // Prevent triggering canvas shortcuts while typing
    if (event.key === 'Enter')
    {
      event.preventDefault();
      finishEditing(true);
    }
    else if (event.key === 'Escape')
    {
      event.preventDefault();
      finishEditing(false);
    }
  });

  // Also save if the user clicks outside the input
  input.addEventListener('blur', () => finishEditing(true));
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
  else if (key === 'escape' && linkingChildBubble)
  {
    event.preventDefault();
    linkingChildBubble = null;
    if (canvas) canvas.style.cursor = 'default';
    renderAll();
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

const saveBtn = document.getElementById('saveBtn');
saveBtn?.addEventListener('click', () => {
  saveBubblesToJson();
});

// Initial draw
renderAll();
