const router  = require("express").Router();
const Blog    = require("../models/Blog");
const protect = require("../middleware/authMiddleware");

// ── GET /api/blogs  — public feed (published only) ───────────────
// Optional ?author=id filter — still only published posts
router.get("/", async (req, res) => {
  try {
    const filter = { published: true };
    if (req.query.author) filter.author = req.query.author;

    const blogs = await Blog.find(filter)
      .populate("author", "firstName lastName handle avatar")
      .sort({ createdAt: -1 })
      .limit(20);

    res.json(blogs);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── GET /api/blogs/drafts  — owner's drafts (protected) ──────────
// Returns ONLY the logged-in user's unpublished posts.
// Must come BEFORE /:id so Express doesn't treat "drafts" as an id.
router.get("/drafts", protect, async (req, res) => {
  try {
    const drafts = await Blog.find({
      author:    req.user._id,
      published: false,
    })
      .populate("author", "firstName lastName handle avatar")
      .sort({ updatedAt: -1 }); // most recently saved first

    res.json(drafts);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── GET /api/blogs/:id  — single post (increments views) ─────────
router.get("/:id", async (req, res) => {
  try {
    const blog = await Blog.findByIdAndUpdate(
      req.params.id,
      { $inc: { views: 1 } },
      { new: true }
    ).populate("author", "firstName lastName handle avatar bio");

    if (!blog) return res.status(404).json({ message: "Post not found." });
    res.json(blog);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── POST /api/blogs  — create post (protected) ───────────────────
// published: false → saved as draft
// published: true  → live on public feed
router.post("/", protect, async (req, res) => {
  try {
    const { title, subtitle, content, tags, readTime, banner, published } = req.body;
    if (!title || !content)
      return res.status(400).json({ message: "Title and content are required." });

    const blog = await Blog.create({
      title, subtitle, content, tags, readTime, banner,
      published: published === true,
      author: req.user._id,
    });

    res.status(201).json(blog);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// ── PUT /api/blogs/:id  — update post (protected, owner only) ────
router.put("/:id", protect, async (req, res) => {
  try {
    const blog = await Blog.findById(req.params.id);
    if (!blog) return res.status(404).json({ message: "Post not found." });

    if (blog.author.toString() !== req.user._id.toString())
      return res.status(403).json({ message: "Not authorized." });

    const fields = ["title", "subtitle", "content", "tags", "readTime", "banner", "published"];
    fields.forEach((f) => { if (req.body[f] !== undefined) blog[f] = req.body[f]; });

    await blog.save();
    res.json(blog);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── PATCH /api/blogs/:id/like  — toggle like (protected) ─────────
router.patch("/:id/like", protect, async (req, res) => {
  try {
    const blog = await Blog.findById(req.params.id);
    if (!blog) return res.status(404).json({ message: "Post not found." });

    const liked = blog.likes.includes(req.user._id);
    if (liked) blog.likes.pull(req.user._id);
    else        blog.likes.push(req.user._id);

    await blog.save();
    res.json({ likes: blog.likes.length, liked: !liked });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── DELETE /api/blogs/:id  — delete post (protected, owner only) ──
router.delete("/:id", protect, async (req, res) => {
  try {
    const blog = await Blog.findById(req.params.id);
    if (!blog) return res.status(404).json({ message: "Post not found." });

    if (blog.author.toString() !== req.user._id.toString())
      return res.status(403).json({ message: "Not authorized." });

    await blog.deleteOne();
    res.json({ message: "Post deleted." });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;

