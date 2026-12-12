document.addEventListener('input', function (e) {
  var range = e.target;
  if (!range.classList || !range.classList.contains('ba__range')) return;
  var wrap = range.closest('.ba');
  if (wrap) wrap.style.setProperty('--pos', range.value + '%');
});
