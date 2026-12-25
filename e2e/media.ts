/** Two minutes of silence. It plays in a <video>, with a real duration and seeking. */
export const media = `<script>
  const rate = 8000, seconds = 120, size = rate * seconds;
  const view = new DataView(new ArrayBuffer(44 + size));
  const text = (at, value) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); view.setUint32(4, 36 + size, true); text(8, "WAVEfmt "); view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, rate, true);
  view.setUint32(28, rate, true); view.setUint16(32, 1, true); view.setUint16(34, 8, true);
  text(36, "data"); view.setUint32(40, size, true); new Uint8Array(view.buffer, 44).fill(128);
  document.querySelector("video").src = URL.createObjectURL(new Blob([view], { type: "audio/wav" }));
</script>`;
