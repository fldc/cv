<script>
  import Section from '../lib/components/Section.svelte';
  import Intro from '../lib/components/Intro.svelte';

  import Hello from '../lib/content/01-hello.md';
  import Experience from '../lib/content/02-experience.md';
  import Skills from '../lib/content/03-skills.md';
  import Education from '../lib/content/04-education.md';
  import Hobby from '../lib/content/05-hobby.md';
  import Footer from '../lib/content/06-footer.md';

  const sections = [
    { id: 'hello', component: Hello },
    { id: 'experience', component: Experience },
    { id: 'skills', component: Skills },
    { id: 'education', component: Education },
    { id: 'hobby', component: Hobby },
  ];
</script>

<Intro />

<main>
  {#each sections as section (section.id)}
    <Section id={section.id}>
      <section.component />
    </Section>
  {/each}

  <enhanced:img
    src="../lib/assets/me.jpeg?w=600;300"
    sizes="300px"
    id="me"
    alt="Fredrik Storm"
    loading="lazy"
    decoding="async"
  />
</main>

<footer id="footer">
  <Footer />
</footer>

<style lang="scss">
  @use 'sass:color';
  @use '../lib/styles/theme';

  #me {
    display: block;
    height: auto;
    margin: 0 auto;
    max-width: 300px;
    width: 100%;
  }

  #footer {
    background-color: color.adjust(theme.$background-color, $lightness: -2%);
    font-size: 0.875em;
    padding-block: 3em;
    text-align: center;
  }
</style>
