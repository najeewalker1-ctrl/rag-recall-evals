## Why my RAG app couldn't find the one chunk with the invoice number on it

I built a small document Q&A app: upload a PDF, embed the chunks, ask
questions, get answers grounded in the retrieved text. Retrieval was plain
vector cosine similarity — embed the query, pull the top-8 closest chunks,
hand them to the model. It worked well for open-ended questions. It quietly
failed on a specific, common kind of question: "what does clause 4.2 say
about late fees", "what's the balance on invoice INV-88231-Q4" — anything
that hinges on one exact token sitting inside a document that has a lot of
other sections about the same general subject.

The failure is structural, and it's worth understanding why, because it's
not something you tune your way out of.

### Why dense retrieval misses this

Embedding models represent meaning. A rare alphanumeric string — an invoice
number, a clause number, an account ID — is out-of-distribution for the
model. It doesn't carry much semantic content, so it contributes almost
nothing to the resulting vector. The chunk that contains that exact ID and a
chunk that's simply about the same topic (invoices, billing, terms) end up
sitting in nearly the same region of embedding space. Cosine similarity
can't tell them apart, because the thing that actually distinguishes them —
one literal string — isn't meaningfully represented in either vector.

That's fine when there's only a handful of chunks on that topic. It stops
being fine the moment there are twenty, or fifty, or a hundred — which is a
completely ordinary document size, not an edge case. The exact-match chunk
doesn't get moderately harder to find as the topic gets more crowded. It
gets crowded out entirely.

### Measuring it instead of guessing at it

"Dense retrieval misses exact matches" is well-known in the abstract. What I
wanted was an actual number, and a way to make sure a fix actually closes
the gap rather than just feeling like it should. So I built a small,
deterministic eval:

- A synthetic corpus generator: N chunks that all share the same topic
  vocabulary (distractors), plus one chunk that additionally contains the
  query's exact token (the needle).
- A dense-similarity stand-in: topic-word overlap plus small noise, with the
  exact token contributing nothing — modeling the out-of-distribution
  behavior described above without depending on any specific embedding
  model.
- A metric: **recall@8** — how often the needle chunk survives into the
  top-8 results.

Results across increasing corpus size:

```
5 similar chunks     100.0% recall
20 similar chunks     39.7% recall
50 similar chunks     16.3% recall
100 similar chunks     8.0% recall
```

Dense-only retrieval is perfect when there's no competition and collapses to
single digits once the document has a hundred chunks on the same topic.
Adding a keyword/exact-match signal into the ranking — the simplest version
of hybrid search, dense score plus a large boost for a literal substring
match — holds recall at 100% across every corpus size, because exact-match
ranking doesn't degrade with topical crowding the way dense similarity does.

### The general lesson

If your RAG system only ever gets "explain this concept" questions, dense
retrieval alone is fine. The moment users start asking about specific
numbers, codes, names, or identifiers, that architecture has a blind spot
that gets worse as the corpus grows, silently, without raising any errors —
it just quietly returns confident-sounding wrong answers built from the
wrong chunks. The fix generalizes cleanly: fuse a keyword or BM25 signal
into the ranking wherever users might ask exact-match questions, and treat
recall@K on a deliberately adversarial "needle in a topically-similar
haystack" eval as something you measure before shipping, not something you
discover from a support ticket.

Full harness, corpus generator, and before/after numbers (clean-room
reproduction, no proprietary code — the real app this is modelled on is
private):

**https://github.com/najeewalker1-ctrl/rag-recall-evals**
