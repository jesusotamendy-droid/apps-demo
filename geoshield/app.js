
window.addEventListener('DOMContentLoaded', () => {
  const tu = document.getElementById('tab-user');
  const ta = document.getElementById('tab-admin');
  const vu = document.getElementById('view-user');
  const va = document.getElementById('view-admin');
  function openAdmin() {
    ta.classList.add('active'); tu.classList.remove('active');
    va.classList.remove('hidden'); vu.classList.add('hidden');
  }
  function openUser() {
    tu.classList.add('active'); ta.classList.remove('active');
    vu.classList.remove('hidden'); va.classList.add('hidden');
  }
  ta.addEventListener('click', openAdmin);
  tu.addEventListener('click', openUser);
  if (location.hash === '#admin') openAdmin();
});
