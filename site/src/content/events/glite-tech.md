---
title: "Glite Tech"
kind: work
start: 2024-04-15
end: 2026-06-05
summary: "Software Developer; founding backend engineer for this EduTech startup, building the Django backend behind all of its products."
url: "https://glite.ai/"
---

I was hired as Glite's first backend developer, and architected a Django and Django Ninja monolith on AWS (Lambda, Fargate, SQS, RDS and S3) with Firebase Auth. Its 50+ REST endpoints handle 2 million requests a day at 175ms p95 latency, and serve every Glite product. I also built a React frontend used by over 4 million people, onboarded 7 engineers, and mentored 3 directly.

Features I built include a pipeline that generated over 300,000 images through fal.ai, automated podcasts for more than 120,000 learning items using ElevenLabs and OpenAI, and personalised learning content assembled on demand with Redis Queue. User progress is recorded through event sourcing, so knowledge algorithms can be A/B tested without losing data.

I provisioned identical production, staging and development environments across three AWS accounts with Terraform, built a GitHub Actions CI/CD pipeline with automatic rollbacks, and set up observability with Sentry, CloudWatch and incident.io. It caught 18 critical production incidents in six months that previously would not have raised an alert.
