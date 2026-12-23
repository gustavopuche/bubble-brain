const canvas = document.getElementById('bubleCanvas');
const ctx = canvas.getContext('2d');

const radius = 40;

// 1. First Circle (Left, Red)
ctx.beginPath();
// ctx.arc(centerX, centerY, radius, startAngle, endAngle)
ctx.arc(130, 200, radius, 0, Math.PI * 2);
ctx.fillStyle = '#e74c3c';
ctx.fill();
ctx.lineWidth = 3;
ctx.strokeStyle = '#2c3e50';
ctx.stroke();

// 2. Second Circle (Right, Green)
ctx.beginPath();
ctx.arc(270, 200, radius, 0, Math.PI * 2);
ctx.fillStyle = '#2ecc71';
ctx.fill();
ctx.lineWidth = 3;
ctx.strokeStyle = '#2c3e50';
ctx.stroke();
