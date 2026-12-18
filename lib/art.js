'use strict';
// Procedural sample artwork. No customer photographs are required.
function artwork(canvas, item, brand, upload) {
  const c = canvas.getContext('2d');
  const box = (x, y, w, h, r, fill) => {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = fill;
    c.fill();
  };
  function gradient(x, y, x2, y2, colors) {
    const g = c.createLinearGradient(x, y, x2, y2);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  }
  function stroke(points, color, width) {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  c.save();
  c.scale(canvas.width / 1000, canvas.height / 760);
  const key = item?.key;
  if (upload) {
    const s = Math.min(1000 / upload.width, 760 / upload.height);
    box(0, 0, 1000, 760, 0, '#edeae5');
    c.drawImage(
      upload,
      (1000 - upload.width * s) / 2,
      (760 - upload.height * s) / 2,
      upload.width * s,
      upload.height * s
    );
  } else {
    const palette =
      key === 'bottle'
        ? ['#ffe6b0', '#edaf71', '#ae5c34']
        : key === 'journal'
          ? ['#d2e5fa', '#a4bfd0', '#6a838a']
          : ['#d9d7eb', '#bcb4dc', '#797291'];
    box(0, 0, 1000, 760, 0, gradient(100, 0, 920, 760, palette));
    c.save();
    c.filter = 'blur(18px)';
    for (let i = 0; i < 4; i++)
      stroke(
        [
          [i * 280 - 110, -90],
          [i * 280 - 770, 930],
        ],
        '#63392624',
        65
      );
    c.restore();
    c.translate(500, 377);
    c.rotate(key === 'journal' ? 0.18 : -0.19);
    c.shadowColor = '#38231480';
    c.shadowBlur = canvas.width * 0.047;
    c.shadowOffsetX = canvas.width * 0.065;
    c.shadowOffsetY = canvas.width * 0.055;
    if (key === 'bottle') {
      box(-119, -182, 238, 472, 52, '#143a34');
      c.shadowColor = 'transparent';
      c.beginPath();
      c.arc(0, -253, 55, Math.PI, 2 * Math.PI);
      c.strokeStyle = '#172e2d';
      c.lineWidth = 26;
      c.stroke();
      box(-83, -234, 166, 87, 19, gradient(-83, 0, 83, 0, ['#132323', '#495950', '#112927']));
      box(-88, -197, 176, 10, 3, '#101e1b');
      box(-86, -181, 172, 29, 8, '#182f2d');
      box(
        -119,
        -172,
        238,
        470,
        [71, 71, 37, 37],
        gradient(-119, 0, 119, 0, ['#163831', '#487264', '#355649', '#204238', '#102e29'])
      );
      box(-116, -152, 54, 417, 26, gradient(-100, 0, -58, 0, ['#fff1', '#fff0']));
      box(-114, 266, 228, 7, 3, '#10292366');
      stroke(
        [
          [-51, 61],
          [0, -34],
          [50, 61],
          [-16, 61],
          [20, -2],
        ],
        '#f4e9ca',
        8
      );
      c.fillStyle = '#f2e9cc';
      c.font = 'bold 15px Arial';
      c.textAlign = 'center';
      c.fillText('T R A I L    /    6 0 0', 0, 100);
    } else if (key === 'journal') {
      box(-190, -242, 380, 498, 18, '#56311d');
      c.shadowColor = 'transparent';
      box(-180, -240, 370, 485, 16, '#f7e3bd');
      box(-195, -254, 375, 485, 16, gradient(-190, 0, 180, 0, ['#99432d', '#d97245', '#c26134']));
      box(-168, -253, 5, 483, 2, '#6f321753');
      box(123, -255, 14, 494, 2, '#762d1e');
      c.fillStyle = '#fff2da';
      c.font = 'bold 40px Georgia';
      c.fillText('Fieldwork', -125, -91);
      stroke(
        [
          [-122, -55],
          [72, -55],
        ],
        '#fff2da',
        3
      );
      c.font = '18px Arial';
      c.fillText('No. 04     /     Notes', -123, 136);
    } else {
      box(-221, -109, 442, 392, 18, '#d7c096');
      c.shadowColor = 'transparent';
      c.beginPath();
      c.arc(0, -114, 116, Math.PI, Math.PI * 2);
      c.lineWidth = 33;
      c.strokeStyle = '#f8eaca';
      c.stroke();
      box(
        -230,
        -138,
        460,
        413,
        16,
        gradient(-230, -130, 250, 270, ['#fff4da', '#f8e4bc', '#e2be8c'])
      );
      stroke(
        [
          [-225, -108],
          [224, -108],
        ],
        '#c1946255',
        4
      );
      c.fillStyle = '#385446';
      c.font = 'italic 74px Georgia';
      c.textAlign = 'center';
      c.fillText('Market', 0, 60);
      c.fillText('Days', 0, 137);
    }
  }
  c.restore();
  if (brand) {
    c.save();
    c.scale(canvas.width / 1000, canvas.height / 760);
    box(46, 642, 256, 70, 35, '#14382de8');
    stroke(
      [
        [73, 690],
        [89, 663],
        [104, 690],
        [119, 664],
        [134, 690],
      ],
      '#d4f58e',
      6
    );
    c.font = 'bold 26px Arial';
    c.fillStyle = '#fff';
    c.fillText('RANGE', 153, 687);
    c.restore();
  }
}
