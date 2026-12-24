/** @type {HTMLCanvasElement | null} */
const canvas = document.getElementById('bubleCanvas');
const ctx = canvas.getContext('2d');

const radius = 40;

// Store the latest mouse position relative to the canvas
const mouse = { x: 0, y: 0, isOverCanvas: false };

const bubbles = [
  { x: 130, y: 200, text: "Kingdom", color: '#e74c3c' },
  { x: 270, y: 200, text: "Jehovah", color: '#2ecc71' },
];

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ x: number, y: number, radius?: number, text: string, fill?: string }} options
 */
function drawBubbles(ctx, { x, y, radius = 40, text, fill = '#e74c3c' }) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.fillStyle = '#2c3e50';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx?.fillText(text, x, y, radius * 1.8);
}

function renderAll() {
  if (!canvas || !ctx) return;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  bubbles.forEach((bubble) => drawBubbles(ctx, bubble));
}

/**
 * Spawns an inline <input> centered over (x, y) and commits the text on Enter.
 * @param {number} x
 * @param {number} y
 */
function promptBubbleLabel(x, y) {
  if (!canvas) return;

  // 1. Add the new blue circle with empty text first so it appears immediately
  const newBubble = { x, y, radius: 40, text: '', fill: '#3498db' };
  bubbles.push(newBubble);
  renderAll();

  // 2. Create a floating <input> positioned over the circle's viewport coordinates
  const rect = canvas.getBoundingClientRect();
  const input = document.createElement('input');
  input.type = 'text';
  input.placeholder = 'Name...';

  Object.assign(input.style, {
    position: 'fixed',
    left: `${rect.left + x}px`,
    top: `${rect.top + y}px`,
    transform: 'translate(-50%, -50%)',
    width: '72px',
    textAlign: 'center',
    font: 'bold 14px sans-serif',
    color: '#ffffff',
    background: 'transparent',
    border: 'none',
    borderBottom: '1px solid rgba(255, 255, 255, 0.8)',
    outline: 'none',
    zIndex: '1000',
  });

  document.body.appendChild(input);
  input.focus();

  let finished = false;
  const finishEditing = (save) => {
    if (finished) return;
    finished = true;

    if (save && input.value.trim()) {
      newBubble.text = input.value.trim();
    } else if (!save) {
      // Cancel with Escape removes the unfinished bubble
      bubbles.pop();
    }

    input.remove();
    renderAll();
  };

  // 3. Commit on Return (Enter) or cancel on Escape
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
  
  // Also save if the user clicks outside the input
  input.addEventListener('blur', () => finishEditing(true));
}
  
if (canvas) {
  // 1. Track mouse position relative to the canvas top-left corner
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    mouse.isOverCanvas = true;
  });

  canvas.addEventListener('pointerleave', () => {
    mouse.isOverCanvas = false;
  });
}

// 2. Listen for the 'c' key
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
  
  if (event.key.toLowerCase() === 'c')
  {
    // Stop Firefox from opening the Quick Find bar at the bottom
    event.preventDefault();
    console.log(`Captured position: (${mouse.x}, ${mouse.y})`);

    if (!event.repeat && mouse.isOverCanvas)
    {
      promptBubbleLabel(mouse.x, mouse.y);
    }    
  }
});

/**
 * Prompts the user for a file location and saves the `bubbles` array as JSON.
 */
async function saveBubblesToJson() {
  const jsonString = JSON.stringify(bubbles, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json' });

  // 1. Modern File System Access API (Chrome / Edge / Brave)
  if ('showSaveFilePicker' in window) {
    try {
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
    } catch (err) {
      // User cancelled the save dialog
      if (err instanceof DOMException && err.name === 'AbortError') return;
      throw err;
    }
  }

  // 2. Fallback for Firefox (triggers browser Save File / Download dialog)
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
