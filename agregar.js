'use strict';

const $ = id => document.getElementById(id);
const now = new Date();
const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
const month = today.slice(0, 7);
const params = new URLSearchParams(location.search);
const editId = params.get('editar');
const newId = crypto.randomUUID();
let original = null;
let receipt = null;
let imageLoading = false;

function message(text) { $('status').textContent = text; }
function categories(state, selected) {
  const options = state.categorias.filter(c => c.tipo === $('txTipo').value);
  $('txCat').replaceChildren(...options.map(category => {
    const option = document.createElement('option');
    option.value = category.id;
    option.textContent = `${category.emoji || '🏷️'} ${category.nombre}`;
    return option;
  }));
  if (options.some(c => c.id === selected)) $('txCat').value = selected;
  $('categoryChoices').replaceChildren(...options.map(category => {
    const button = document.createElement('button');
    const icon = document.createElement('span');
    const name = document.createElement('span');
    button.type = 'button';
    button.className = 'category-choice';
    button.dataset.category = category.id;
    icon.textContent = category.emoji || '🏷️';
    icon.setAttribute('aria-hidden', 'true');
    name.textContent = category.nombre;
    button.append(icon, name);
    button.addEventListener('click', () => {
      $('txCat').value = category.id;
      updateCategorySelection();
    });
    return button;
  }));
  updateCategorySelection();
  if (!options.length && ['ingreso', 'gasto'].includes($('txTipo').value)) {
    $('categoryChoices').textContent = 'Crea una categoría en Ajustes antes de guardar.';
  }
}

function updateCategorySelection() {
  $('categoryChoices').querySelectorAll('button').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.category === $('txCat').value));
  });
}

function updateFields() {
  const type = $('txTipo').value;
  const isIncome = type === 'ingreso';
  const isNote = type === 'nota';
  const isTransfer = type === 'transferencia';
  $('incomeDetails').classList.toggle('hidden', !isIncome);
  $('receiptFields').classList.toggle('hidden', type !== 'gasto');
  $('amountField').classList.toggle('hidden', isNote);
  $('amountTools').classList.toggle('hidden', isNote);
  $('txMonto').required = !isNote;
  $('categoryField').classList.toggle('hidden', isNote || isTransfer);
  $('accountField').classList.toggle('hidden', isNote || isTransfer);
  $('transferFields').classList.toggle('hidden', !isTransfer);
  $('txOrigen').required = isTransfer;
  $('txDestino').required = isTransfer;
  $('txNota').required = isNote;
  $('noteLabel').textContent = isNote ? 'Escribe tu nota' : 'Nota o descripción (opcional)';
  $('movementReceiptPreview').classList.toggle('hidden', !receipt);
  $('removeReceipt').classList.toggle('hidden', !receipt);
  if (receipt) $('movementReceiptPreview').src = receipt;
  else $('movementReceiptPreview').removeAttribute('src');
  const factor = { semanal: 52, quincenal: 24, mensual: 12, anual: 1 }[$('txFrecuencia').value];
  const amount = Number($('txMonto').value);
  const money = n => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
  $('incomeEstimate').textContent = factor && amount > 0
    ? `Si recibes esta cantidad con esa frecuencia: aproximadamente ${money(amount * factor / 12)} al mes y ${money(amount * factor)} al año. No se crean ingresos automáticamente.`
    : 'La frecuencia es solo informativa; cada ingreso se registra por separado.';
}

async function loadReceipt(file) {
  if (!file || !file.type.startsWith('image/')) { message('Elige una imagen válida.'); return; }
  imageLoading = true;
  $('txSubmit').disabled = true;
  $('receiptCamera').disabled = true;
  $('receiptGallery').disabled = true;
  $('removeReceipt').disabled = true;
  try {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
        image.src = url;
      });
      const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('No se pudo procesar la imagen');
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      receipt = canvas.toDataURL('image/jpeg', 0.75);
      updateFields();
      message('Recibo listo para guardar.');
    } finally { URL.revokeObjectURL(url); }
  } catch (_) { message('No se pudo abrir la imagen. Prueba otra.'); }
  finally {
    imageLoading = false;
    $('txSubmit').disabled = false;
    $('receiptCamera').disabled = false;
    $('receiptGallery').disabled = false;
    $('removeReceipt').disabled = false;
  }
}

['receiptCamera', 'receiptGallery'].forEach(id => $(id).addEventListener('change', async event => {
  const file = event.target.files?.[0];
  if (file) await loadReceipt(file);
  event.target.value = '';
}));
$('removeReceipt').addEventListener('click', () => { receipt = null; updateFields(); });
['txMonto', 'txFrecuencia'].forEach(id => $(id).addEventListener('input', updateFields));
document.querySelectorAll('[data-amount]').forEach(button => button.addEventListener('click', () => {
  $('txMonto').value = button.dataset.amount;
  updateFields();
}));
$('calculate').addEventListener('click', () => {
  const first = Number($('txMonto').value);
  const second = Number($('operand').value);
  if ($('txMonto').value === '' || $('operand').value === '' || !Number.isFinite(first) || !Number.isFinite(second)) {
    message('Escribe los dos números para calcular.');
    return;
  }
  const op = $('operation').value;
  if (op === 'divide' && second === 0) { message('No se puede dividir entre cero.'); return; }
  const result = op === 'add' ? first + second : op === 'subtract' ? first - second : op === 'multiply' ? first * second : first / second;
  const rounded = Math.round((result + Number.EPSILON) * 100) / 100;
  if (!Number.isFinite(rounded) || rounded <= 0) { message('La cantidad debe ser al menos $0.01.'); return; }
  $('txMonto').value = String(rounded);
  updateFields();
  message('Cantidad actualizada.');
});

$('txForm').addEventListener('submit', async event => {
  event.preventDefault();
  if (imageLoading) return;
  const type = $('txTipo').value;
  const amount = Number($('txMonto').value);
  if ((type !== 'nota' && (!Number.isFinite(amount) || amount <= 0)) ||
      (['ingreso', 'gasto'].includes(type) && !$('txCat').value) || !$('txFecha').value ||
      (type === 'nota' && !$('txNota').value.trim())) {
    message('Revisa la cantidad, la categoría y la fecha.');
    return;
  }
  if (type === 'transferencia' && (!$('txOrigen').value.trim() || !$('txDestino').value.trim() ||
      $('txOrigen').value.trim().toLocaleLowerCase() === $('txDestino').value.trim().toLocaleLowerCase())) {
    message('Escribe dos cuentas diferentes para la transferencia.');
    return;
  }
  $('txSubmit').disabled = true;
  try {
    const latest = await FinanceStorage.load(month);
    const index = editId ? latest.movimientos.findIndex(m => m.id === editId) : -1;
    if (editId && (index < 0 || JSON.stringify(latest.movimientos[index]) !== JSON.stringify(original))) {
      message('Este movimiento cambió o se eliminó en otra pestaña. Vuelve a abrirlo antes de guardar.');
      return;
    }
    if (['gasto', 'ingreso'].includes(type) && !latest.categorias.some(c => c.id === $('txCat').value && c.tipo === type)) {
      message('La categoría ya no está disponible. Vuelve a elegirla.');
      categories(latest, '');
      return;
    }
    const movement = {
      ...(index >= 0 ? latest.movimientos[index] : {}),
      id: editId || newId,
      tipo: type,
      monto: type === 'nota' ? 0 : amount,
      catId: ['gasto', 'ingreso'].includes(type) ? $('txCat').value : '',
      fecha: $('txFecha').value,
      nota: $('txNota').value.trim(),
      fuente: $('txTipo').value === 'ingreso' ? $('txFuente').value.trim() : '',
      frecuenciaIngreso: $('txTipo').value === 'ingreso' ? $('txFrecuencia').value : '',
      cuenta: ['gasto', 'ingreso'].includes(type) ? $('txCuenta').value.trim() : '',
      origen: type === 'transferencia' ? $('txOrigen').value.trim() : '',
      destino: type === 'transferencia' ? $('txDestino').value.trim() : '',
      recibo: receipt
    };
    if (index >= 0) latest.movimientos[index] = movement;
    else {
      const existing = latest.movimientos.findIndex(m => m.id === newId);
      if (existing >= 0) latest.movimientos[existing] = movement;
      else latest.movimientos.unshift(movement);
    }
    const result = await FinanceStorage.save(latest);
    if (!result.localSaved || !result.backupSaved) {
      original = movement;
      $('formFields').disabled = true;
      message('El movimiento se guardó en una sola copia. Vuelve a Movimientos y descarga un respaldo en Ajustes.');
      return;
    }
    location.href = './?seccion=movimientos';
  } catch (error) {
    message(error.code === 'STALE_STATE'
      ? 'Los datos cambiaron en otra pestaña. Revisa el movimiento e intenta guardarlo de nuevo.'
      : 'No se pudo guardar. Revisa el espacio disponible y vuelve a intentarlo.');
  } finally { $('txSubmit').disabled = false; }
});

(async function init() {
  try {
    if (localStorage.getItem('valeisac_tema') === 'dark') document.documentElement.dataset.theme = 'dark';
    const state = await FinanceStorage.load(month);
    $('txFecha').value = today;
    if (editId) {
      original = state.movimientos.find(m => m.id === editId);
      if (!original) { message('No se encontró el movimiento.'); return; }
      $('formTitle').textContent = 'Editar movimiento';
      $('txSubmit').textContent = 'Guardar cambios';
      $('txTipo').value = original.tipo;
      $('txMonto').value = original.monto;
      $('txFecha').value = original.fecha;
      $('txNota').value = original.nota || '';
      $('txFuente').value = original.fuente || '';
      $('txFrecuencia').value = original.frecuenciaIngreso || '';
      $('txCuenta').value = original.cuenta || '';
      $('txOrigen').value = original.origen || '';
      $('txDestino').value = original.destino || '';
      receipt = original.recibo || null;
    }
    categories(state, original?.catId);
    $('txTipo').addEventListener('change', async () => {
      try { categories(await FinanceStorage.load(month), ''); updateFields(); }
      catch (_) { message('No se pudieron leer las categorías guardadas.'); }
    });
    updateFields();
    $('formFields').disabled = false;
  } catch (_) { message('No se pudieron leer tus datos. No se cambió nada.'); }
})();
