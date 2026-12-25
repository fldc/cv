<script>
  import '#lib/styles/global.scss';

  let { children } = $props();
</script>

<svelte:head>
  <noscript>
    <style>
      .wrapper {
        opacity: 1 !important;
        transform: none !important;
      }
    </style>
  </noscript>
</svelte:head>

{@render children()}
