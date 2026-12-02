/* =====================================================================
   CEPROCENTER — INICIO DE SESIÓN COMPARTIDO
   ---------------------------------------------------------------------
   Lo usan Matrículas, Control de Calificaciones, Calendario Docente y
   Rol de Pagos. La clave NO está escrita en ningún archivo: la persona
   la escribe una vez y queda guardada en ese navegador (sirve para todas
   las herramientas). El Apps Script dice si es la clave de administración
   (ve todo) o la del equipo (todo menos lo financiero).
   ===================================================================== */
(function () {
  var K_CLAVE = 'cpc_sesion_clave';
  var K_ROL = 'cpc_sesion_rol';

  function leer(k) {
    try { return sessionStorage.getItem(k) || localStorage.getItem(k) || ''; } catch (e) { return ''; }
  }
  function borrar() {
    try {
      [K_CLAVE, K_ROL].forEach(function (k) { sessionStorage.removeItem(k); localStorage.removeItem(k); });
    } catch (e) {}
  }
  function guardar(clave, rol, recordar) {
    borrar();
    try {
      var s = recordar ? localStorage : sessionStorage;
      s.setItem(K_CLAVE, clave);
      s.setItem(K_ROL, rol);
    } catch (e) {}
  }

  var apiActual = '';
  var esperando = [];

  var CPC = window.CPC = {
    clave: function () { return leer(K_CLAVE); },
    rol: function () { return leer(K_ROL); },
    esAdmin: function () { return leer(K_ROL) === 'admin'; },

    // Si ya hay sesión, sigue. Si no, muestra la pantalla de clave y espera.
    asegurarSesion: function (apiUrl) {
      apiActual = apiUrl || apiActual;
      if (CPC.clave() && CPC.rol()) { pintarBoton(); return Promise.resolve(CPC.rol()); }
      return new Promise(function (resolve) { esperando.push(resolve); mostrarLogin(''); });
    },

    // Exige la clave de administración (para páginas solo financieras).
    exigirAdmin: function (apiUrl) {
      return CPC.asegurarSesion(apiUrl).then(function (rol) {
        if (rol === 'admin') return rol;
        mostrarLogin('Esta herramienta es solo para administración. Entra con la clave de administración.', true);
        return new Promise(function () {}); // no continúa
      });
    },

    cerrarSesion: function () { borrar(); location.reload(); },

    // Se llama sola cuando el servidor responde que la clave ya no sirve (por ejemplo, si se cambió).
    sesionVencida: function () {
      if (document.getElementById('cpc_login')) return;
      borrar();
      mostrarLogin('Tu clave ya no es válida (puede que la hayan cambiado). Vuelve a ingresarla.', false, true);
    }
  };

  // Detecta respuestas "Clave inválida" del Apps Script en cualquier parte de la herramienta.
  var fetchOriginal = window.fetch.bind(window);
  window.fetch = function (input, init) {
    return fetchOriginal(input, init).then(function (res) {
      try {
        if (String(input).indexOf('script.google.com') !== -1) {
          res.clone().json().then(function (j) {
            if (j && j.error && /^Clave (inválida|incorrecta)/.test(String(j.error)) && CPC.clave()) CPC.sesionVencida();
          }).catch(function () {});
        }
      } catch (e) {}
      return res;
    });
  };

  function estilos() {
    if (document.getElementById('cpc_login_css')) return;
    var css = document.createElement('style');
    css.id = 'cpc_login_css';
    css.textContent =
      '#cpc_login{position:fixed;inset:0;z-index:99999;background:rgba(36,39,58,.55);display:flex;align-items:center;justify-content:center;padding:18px;font-family:Nunito,Arial,sans-serif;}' +
      '#cpc_login .cpc-card{background:#fff;border-radius:16px;max-width:380px;width:100%;padding:28px 24px;box-shadow:0 18px 50px rgba(0,0,0,.25);text-align:center;color:#24273A;}' +
      '#cpc_login img{height:46px;width:auto;max-width:220px;object-fit:contain;margin-bottom:10px;}' +
      '#cpc_login h2{margin:4px 0 6px;font-size:20px;}' +
      '#cpc_login p{margin:0 0 16px;font-size:14px;color:#767C93;}' +
      '#cpc_login input[type=password]{width:100%;box-sizing:border-box;padding:12px 14px;border:1px solid #DEE2EA;border-radius:10px;font-size:16px;margin-bottom:10px;}' +
      '#cpc_login label{display:flex;gap:8px;align-items:center;justify-content:center;font-size:13px;color:#767C93;margin-bottom:14px;cursor:pointer;}' +
      '#cpc_login button{width:100%;padding:12px;border:0;border-radius:10px;background:#7A9A1E;color:#fff;font-size:15px;font-weight:700;cursor:pointer;}' +
      '#cpc_login button:disabled{opacity:.6;cursor:wait;}' +
      '#cpc_login .cpc-err{color:#D9614F;font-size:13px;min-height:18px;margin-top:10px;}' +
      '#cpc_login .cpc-link{background:none;color:#767C93;font-weight:600;margin-top:8px;font-size:13px;}' +
      '#cpc_sesion_btn{position:fixed;left:12px;bottom:12px;z-index:9000;background:#fff;border:1px solid #DEE2EA;border-radius:999px;padding:6px 12px;font:600 12px Nunito,Arial,sans-serif;color:#767C93;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.08);}' +
      '@media print{#cpc_sesion_btn{display:none;}}';
    document.head.appendChild(css);
  }

  function pintarBoton() {
    function poner() {
      if (document.getElementById('cpc_sesion_btn') || !document.body) return;
      estilos();
      var b = document.createElement('button');
      b.id = 'cpc_sesion_btn';
      b.type = 'button';
      b.title = 'Cerrar sesión en este navegador';
      b.textContent = '🔒 ' + (CPC.esAdmin() ? 'Administración' : 'Equipo') + ' · Cerrar sesión';
      b.onclick = function () { if (confirm('¿Cerrar sesión en este navegador? Te pedirá la clave la próxima vez.')) CPC.cerrarSesion(); };
      document.body.appendChild(b);
    }
    if (document.body) poner(); else document.addEventListener('DOMContentLoaded', poner);
  }

  function mostrarLogin(mensaje, soloAdmin, recargarAlEntrar) {
    function pintar() {
      estilos();
      var viejo = document.getElementById('cpc_login');
      if (viejo) viejo.remove();
      var logo = new URL('logo.png', location.href).href;
      var w = document.createElement('div');
      w.id = 'cpc_login';
      w.innerHTML =
        '<div class="cpc-card">' +
        '<img src="' + logo + '" alt="Ceprocenter" onerror="this.remove()">' +
        '<h2>Herramientas internas</h2>' +
        '<p>' + (mensaje || 'Ingresa tu clave para continuar.') + '</p>' +
        '<input id="cpc_login_clave" type="password" autocomplete="current-password" placeholder="Clave">' +
        '<label><input id="cpc_login_recordar" type="checkbox" checked> Recordar en este dispositivo</label>' +
        '<button id="cpc_login_btn" type="button">Entrar</button>' +
        (soloAdmin ? '<button class="cpc-link" id="cpc_login_salir" type="button">Cerrar la sesión actual</button>' : '') +
        '<div class="cpc-err" id="cpc_login_err"></div>' +
        '<p style="margin:10px 0 0;font-size:12px;">En computadoras compartidas, desmarca "Recordar".</p>' +
        '</div>';
      document.body.appendChild(w);
      var inp = document.getElementById('cpc_login_clave');
      var btn = document.getElementById('cpc_login_btn');
      var err = document.getElementById('cpc_login_err');
      if (soloAdmin) document.getElementById('cpc_login_salir').onclick = function () { CPC.cerrarSesion(); };
      inp.focus();
      inp.onkeydown = function (ev) { if (ev.key === 'Enter') entrar(); };
      btn.onclick = entrar;

      function entrar() {
        var clave = inp.value;
        if (!clave) { err.textContent = 'Escribe la clave.'; return; }
        if (!apiActual) { err.textContent = 'Primero conecta la URL del Apps Script.'; return; }
        btn.disabled = true; err.textContent = 'Verificando…';
        fetchOriginal(apiActual, {
          method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'login', clave: clave })
        }).then(function (r) { return r.json(); }).then(function (j) {
          btn.disabled = false;
          if (!j || !j.ok) { err.textContent = (j && j.error) || 'Clave incorrecta.'; inp.value = ''; inp.focus(); return; }
          if (soloAdmin && j.rol !== 'admin') { err.textContent = 'Esa clave no es de administración.'; inp.value = ''; return; }
          guardar(clave, j.rol, document.getElementById('cpc_login_recordar').checked);
          if (recargarAlEntrar) { location.reload(); return; }
          w.remove();
          pintarBoton();
          var pendientes = esperando; esperando = [];
          pendientes.forEach(function (f) { f(j.rol); });
        }).catch(function () {
          btn.disabled = false; err.textContent = 'Sin conexión. Intenta de nuevo.';
        });
      }
    }
    if (document.body) pintar(); else document.addEventListener('DOMContentLoaded', pintar);
  }
})();
