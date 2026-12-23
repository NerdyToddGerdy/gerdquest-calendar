// The landing page's small touches, once it has drawn.
// Put today's real date on the hero card (the static text is the no-JS fallback).
;(function () {
  var d = new Date(), head = document.getElementById('leaf-head'), num = document.getElementById('leaf-num')
  if (!head || !num) return
  var days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  var months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  head.textContent = days[d.getDay()] + ', ' + months[d.getMonth()]
  num.textContent = String(d.getDate())
})()
// Show the phone CTA bar once the hero button is out of view.
;(function () {
  var cta = document.getElementById('cta'), bar = document.getElementById('sticky')
  if (!cta || !bar || !('IntersectionObserver' in window)) return
  document.body.classList.add('has-sticky')
  new IntersectionObserver(function (e) { bar.classList.toggle('on', !e[0].isIntersecting && e[0].boundingClientRect.top < 0) }).observe(cta)
})()
