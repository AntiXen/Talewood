import Link from "next/link";

export type Guide = {
  slug: string;
  title: string; // H1 and on-page title
  seoTitle: string; // under 60 characters
  description: string; // under 155 characters
  published: string;
  updated: string;
  readMinutes: number;
  answer: string; // the two sentence direct answer shown first (AI Overviews, featured snippets)
  Body: () => React.ReactNode;
};

export const guides: Guide[] = [
  {
    slug: "explaining-pet-death-to-a-child",
    title: "How to explain the death of a pet to a child",
    seoTitle: "How to explain pet death to a child, gently",
    description:
      "Simple words to use, words to avoid, what to expect at each age, and small rituals that help a child say goodbye to a dog or cat.",
    published: "2026-12-07",
    updated: "2026-12-07",
    readMinutes: 7,
    answer:
      "Tell them soon, in plain words: say that the pet died and that their body stopped working, rather than saying the pet went to sleep or went away. Then let them ask questions, let them see that you are sad too, and give them a small way to say goodbye.",
    Body: () => (
      <>
        <p>
          For many children, the family dog or cat is their first experience of death. How the adults around them handle that week can shape how they
          understand loss for a long time. You do not need perfect words. You need honest ones, said kindly, more than once.
        </p>

        <h2>Tell them soon, and tell them yourself</h2>
        <p>
          Children notice an empty bed or a quiet house very quickly, and silence can frighten them more than the truth. Choose a calm moment, sit at their
          level, and tell them in your own voice. If the pet is very ill, it often helps to prepare them before the day comes: &ldquo;Pepper is very sick, and
          the vet does not think she will get better.&rdquo;
        </p>

        <h2>Use the word &ldquo;died&rdquo;</h2>
        <p>
          Soft phrases feel kinder to adults, but they confuse children. A child who hears that the dog &ldquo;was put to sleep&rdquo; may become afraid of
          going to sleep. A child told the cat &ldquo;went away&rdquo; may wait at the window, or wonder what they did to make her leave.
        </p>
        <p>Plain words are gentler in the end. For example:</p>
        <ul>
          <li>&ldquo;Pepper died this morning. That means her body stopped working. She cannot eat or play or feel hurt anymore.&rdquo;</li>
          <li>&ldquo;She was very old and very sick, and the vet helped her die peacefully so she would not be in pain.&rdquo;</li>
          <li>&ldquo;It is nobody&rsquo;s fault. Nothing you did or said made this happen.&rdquo;</li>
        </ul>
        <p>
          That last sentence matters more than it seems. Young children often believe their thoughts or behavior can cause things to happen, so say it out
          loud even if they have not asked.
        </p>

        <h2>What to expect at different ages</h2>
        <h3>Under 5</h3>
        <p>
          Very young children do not yet understand that death is permanent. They may ask when the dog is coming back, again and again. Answer the same way each
          time, calmly. Repetition is how they learn it, not a sign that you explained it badly.
        </p>
        <h3>Ages 5 to 9</h3>
        <p>
          Children this age start to understand that death is final, and they often ask very direct questions about the body, the vet or what happens next. Short,
          honest answers are best. It is fine to say &ldquo;I don&rsquo;t know&rdquo; and to share what your family believes.
        </p>
        <h3>Ages 10 and up</h3>
        <p>
          Older children understand death much as adults do. They may want to be part of decisions, to be present at the end, or to grieve privately. Ask them
          what they would like, rather than deciding for them.
        </p>

        <h2>Let them see that you are sad</h2>
        <p>
          You do not have to hide your tears. When a child sees a parent cry for a pet, they learn that sadness is a normal part of loving someone, and that it can
          be shared. Name the feeling out loud: &ldquo;I&rsquo;m sad because I miss Pepper. It&rsquo;s okay to feel sad.&rdquo;
        </p>
        <p>
          Children also grieve in bursts. They may cry hard and then ask to go and play ten minutes later. That is normal and healthy, not a sign that they did not
          care.
        </p>

        <h2>Give them a way to say goodbye</h2>
        <p>Small rituals help children turn a big feeling into something they can do with their hands. A few ideas:</p>
        <ul>
          <li>Draw a picture or write a letter to the pet, and keep it somewhere special.</li>
          <li>Plant a flower or a small tree in the garden or in a pot by the window.</li>
          <li>Make a memory box with the collar, a favorite toy and a few photos.</li>
          <li>Hold a short family goodbye where everyone shares one favorite memory.</li>
          <li>Read a picture book about losing a pet together, and talk about the pictures.</li>
        </ul>

        <h2>Keep the rest of life steady</h2>
        <p>
          Familiar routines reassure children that their world is still safe. Keep mealtimes, bedtimes and school as normal as you can, and let teachers know what
          has happened so they can be gentle too.
        </p>

        <h2>Should we get a new pet right away?</h2>
        <p>
          A new puppy or kitten can bring real joy, but bringing one home immediately can teach a child that loved ones are replaceable. Many families wait until
          everyone, including the child, has had time to grieve and talks about it openly before deciding.
        </p>

        <h2>When to ask for help</h2>
        <p>
          Sadness, questions and changes in sleep are normal for a few weeks. If, after a month or more, a child still cannot sleep, stops eating well, seems
          withdrawn from friends, or talks about wanting to die to be with the pet, talk to your pediatrician or a children&rsquo;s counselor. Asking for help
          early is a kind thing to do.
        </p>

        <h2>A book made about their own pet</h2>
        <p>
          Many families find that reading a story together makes the conversation easier, because the child can point at the pictures and ask questions in their
          own time. If you would like a picture book written about your own dog or cat, with their name and the real things they loved, our{" "}
          <Link href="/pet-loss-book-for-kids">personalized storybook</Link> was made for exactly this.
        </p>
      </>
    ),
  },
  {
    slug: "pet-memorial-ideas",
    title: "Pet memorial ideas that feel personal",
    seoTitle: "Pet memorial ideas: 16 ways to remember your pet",
    description:
      "Sixteen pet memorial ideas for dogs, cats and every companion, from small things you can do today to keepsakes for years. Most cost little or nothing.",
    published: "2026-12-07",
    updated: "2026-12-07",
    readMinutes: 8,
    answer:
      "The pet memorial ideas that help most are the ones tied to who your pet really was: a habit, a favorite place, a sound. Below are sixteen ideas, from things you can do this afternoon to keepsakes that last for years.",
    Body: () => (
      <>
        <p>
          There is no right way to remember a pet. Some people want something to hold, some want something to do, and some just want a quiet place to go back to.
          Read through these and notice which ones make you think of them. That feeling is usually the best guide.
        </p>

        <h2>Things you can do today</h2>
        <h3>1. Write down the small things</h3>
        <p>
          The way they sighed before lying down. The spot on the sofa that was theirs. Small details fade first, so write them now, even as a list on your phone.
          Many people say this list becomes the thing they treasure most.
        </p>
        <h3>2. Gather the photos in one place</h3>
        <p>
          Photos tend to be scattered across phones, old computers and other people&rsquo;s cameras. Ask family and friends to send theirs too. You will find
          moments you never knew were captured.
        </p>
        <h3>3. Save the sounds</h3>
        <p>
          Look through your videos for a bark, a purr or the jingle of a collar. Save those clips together. Sound brings memories back in a way photos sometimes
          cannot.
        </p>
        <h3>4. Light a candle at their time of day</h3>
        <p>
          If they always greeted you at six, or slept at your feet each night, a candle at that time gives the empty moment a gentle shape for the first weeks.
        </p>

        <h2>Things to make or keep</h2>
        <h3>5. A memory box</h3>
        <p>Their collar, tag, a favorite toy, a lock of fur, a few printed photos. A plain box on a shelf can hold a lot of love.</p>
        <h3>6. A paw print or nose print</h3>
        <p>
          If you are with them at the end, many vets and crematoriums can make a clay or ink paw print. Ask before the appointment, as it is hard to think of in
          the moment.
        </p>
        <h3>7. A portrait</h3>
        <p>An illustrated or painted portrait from a favorite photo can hang where they used to sit. Choose a photo that shows their personality, not just their face.</p>
        <h3>8. A photo book or memorial video</h3>
        <p>
          Putting photos in order tells their story from the first day to the last. It also gives you something to share with people who loved them but could not be
          there.
        </p>
        <h3>9. A picture book for the children</h3>
        <p>
          A simple story about their life, with their name and their real habits, helps children understand what happened and gives the family a way to talk about
          them for years.
        </p>

        <h2>Places to remember them</h2>
        <h3>10. Plant something</h3>
        <p>
          A rose bush, a small tree or a pot of their favorite sunny spot flowers. Something that grows and comes back each spring is a comforting thing to tend.
        </p>
        <h3>11. A memorial stone or bench</h3>
        <p>A stone with their name in the garden, or a bench at the park where you walked them, gives you a place to sit with them.</p>
        <h3>12. An online memorial page</h3>
        <p>
          A memorial page online lets friends and family who live far away leave a message and see their photos. It also keeps everything together in one place
          that will not get lost in a move.
        </p>

        <h2>Ways to honor them by helping others</h2>
        <h3>13. Donate in their name</h3>
        <p>
          A gift to a local shelter or rescue in their name, perhaps on their birthday, turns some of the grief into care for animals who are still waiting for a
          home.
        </p>
        <h3>14. Pass on their things</h3>
        <p>Unopened food, beds, blankets and leads are always needed by shelters and foster homes. Some people keep one thing and give the rest.</p>
        <h3>15. Volunteer</h3>
        <p>Walking dogs or socializing cats at a shelter can be a gentle way back to being around animals, when you are ready.</p>

        <h2>For the years ahead</h2>
        <h3>16. Mark their days</h3>
        <p>
          Their birthday, the day they came home, and the day they died. A short walk on their old route, a favorite treat for the dog next door, or a quiet
          gathering with the people who knew them. Remembering together makes the day lighter.
        </p>

        <h2>A memorial that brings these together</h2>
        <p>
          Several of these ideas, the photos, the sounds, the story for the children and a place friends can visit, are what we built Lanternfield around. If that
          sounds right for you, <Link href="/how-it-works">here is how it works</Link>. If not, any idea above is a beautiful place to start.
        </p>
      </>
    ),
  },
];

export const getGuide = (slug: string) => guides.find((g) => g.slug === slug);
