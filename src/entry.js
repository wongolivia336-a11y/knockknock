if (
  import.meta.env.MODE !== 'embedded' &&
  new URLSearchParams(location.search).get('edition') === 'classic'
) {
  import('./main.jsx');
} else {
  import('./Echo.jsx');
}
