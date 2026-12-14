// creating the client
const express = require("express");
const bodyParser = require("body-parser");
const supabaseClient = require("@supabase/supabase-js");
const dotenv = require("dotenv");

const app = express();
const port = 3000;
dotenv.config();

app.use(bodyParser.json());
app.use(express.static(__dirname + "/public"));

// Initialize Supabase Client
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
const supabase = supabaseClient.createClient(supabaseUrl, supabaseKey);

// get the data from match.html
app.get("/", (req, res) => {
  res.sendFile("public/Match.html", { root: __dirname });
});

// GET /api/matches
app.get("/api/matches", async (req, res) => {
  console.log("Attempting to get all previous analyses");

  // go into supabase and grab the 20 most recent scans
  const { data, error } = await supabase
    .from("matches")
    .select("id, created_at, job_title, match_score, verdict, resultss")
    .order("created_at", { ascending: false })
    .limit(20);

  // if there's an error, tell the user. otherwise share the number of matches
  if (error) {
    console.log(`Error: ${JSON.stringify(error)}`);
    res.statusCode = 500;
    res.json({
      message: "An error occurred when attempting to retrieve your data",
    });
  } else {
    console.log(`Number of matches found: ${data.length}`);
    res.json(data);
  }
});

// POST /api/matches
app.post("/api/matches", async (req, res) => {
  // go and put job data and resume into the database
  console.log("Attempting to Add a new analysis");
  console.log(`Request: ${JSON.stringify(req.body.job_title)}!`);

  const jobTitle = req.body.job_title;
  const jobDescription = req.body.job_description;
  const resumeContent = req.body.resume_content;
  const screeningScore = req.body.screening_score;
  const matchScore = req.body.match_score;
  const verdict = req.body.verdict;
  const results = req.body.results;

  /* This can be used potentiallly as a ref
  if (!isValidStateAbbreviation(state)) {
    console.log(`State: ${state} is Invalid`);
    res.statusCode = 400;
    res.json({
      message: `${state} is not a valid 2 Letter Abbreviation for a state`,
    });
    return;
  }*/

  // check if title is empty or if screening scores and matchscores don't match
  // note!! add the verdict validator later
  if (
    !jobTitle.trim() ||
    !jobDescription.trim() ||
    !resumeContent.trim() ||
    screeningScore < 0 ||
    screeningScore > 100 ||
    matchScore < 0 ||
    matchScore > 100
  ) {
    return res.status(400).json({
      message: "You are missing something necessary for this request",
    });
  }
  // check if verdict is valid (yes or not)
  const { data, error } = await supabase
    .from("matches")
    .insert([
      {
        job_title: jobTitle,
        job_description: jobDescription,
        resume_content: resumeContent,
        screening_score: screeningScore,
        match_score: matchScore,
        verdict: verdict,
        resultss: results,
      },
    ])
    .select();

  if (error) {
    console.log(`Error: ${JSON.stringify(error)}`);
    res.statusCode = 500;
    res.json({
      message: "An error occurred when attempting to save your data",
    });
  } else {
    console.log(`Saved Data: ${JSON.stringify(data[0].id)}`);
    res.json(data);
  }
});

// sleep function needed for
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// POST /api/score
app.post("/api/score", async (req, res) => {
  // declare scores first
  const match_score_url= "https://api.us.apyhub.com/sharpapi/resume-cv-job-match-score";
  const match_status_url =
    "https://api.us.apyhub.com/sharpapi/resume-cv-job-match-score/job/status/";
  const screening_score_url =
    "https://api.us.apyhub.com/namastesumalya/resume-screening-api";
  const job_title = req.body.job_title;
  const job_description = req.body.job_description;
  const resume_content = req.body.resume_content;
  // prep content for screening score
  if (
    !job_title ||
    !job_title.trim() ||
    !job_description ||
    !job_description.trim() ||
    !resume_content ||
    !resume_content.trim()
  ) {
    return res
      .status(400)
      .json({ message: "Job title, job description and resume are required" });
  }

  console.log(`Attempting to score for ${job_title}`);
  const screenRes = await fetch(screening_score_url, {
    method: "POST",
    headers: {
      "apy-token": process.env.APYHUB_TOKEN,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      jobTitle: job_title,
      resumeContent: resume_content,
    }),
  });
  if (!screenRes.ok) {
    console.log(`Resume Screening API failed! More info: ${screenRes.status}`);
    return res.status(502).json({message: "Screening failed! More info in console log!"})
  }

  const screenData = await screenRes.json();

  if (screenData.error) {
    console.log(
      `Resume Screening API failed to POST! More info: ${screenData.error}`,
    );
    return res.status(502).json({
      message:
        "Resume Screening failed. View console log for more information.",
    });
  }

  // later on, add integrity notes to share with the user.
  const screening = {
    score: screenData.score,
    verdict: screenData.verdict,
    strengths: screenData.strengths,
    gaps: screenData.gaps,
  };

  const form = new FormData();
  const resumeFile = new Blob([resume_content], { type: "text/plain" });
  form.append("file", resumeFile, "resume.txt");
  form.append("content", job_description);

  const submitRes = await fetch(match_score_url, {
    method: "POST",
    headers: {
      "apy-token": process.env.APYHUB_TOKEN,
    },
    body: form,
  });
  const submitData = await submitRes.json();
  if (!submitRes.ok || submitData.error || !submitData.job_id) {
    console.log(
      `No Resume Match has started. Please view this for more: ${submitRes.status}`,
    );
    return res
      .status(502)
      .json({
        message:
          "Resume Match has failed, so it cannot start. Please view the console log for more information.",
      });
  }
  const jobId = submitData.job_id;
  const startTime = Date.now();
  let matchResult = null;
  while (Date.now() - startTime < 90000) {
    await sleep(1000);
    const statusRes = await fetch(match_status_url + jobId, {
      headers: {
        "apy-token": process.env.APYHUB_TOKEN,
      },
    });
    // check for too many requests at once
    if (statusRes.status === 429) {
      console.log(`Slow down! You sent too many requests!`);
      await sleep(2000);
      continue;
    }
    if (!statusRes.ok) {
      return res.status(502).json({ message: "Resume job failed!" });
    }
    const statusData = await statusRes.json();
    const status = statusData.data.attributes.status;
    if (status === "success") {
      matchResult = statusData.data.attributes.result;
      break;
    }
    if (status === "failed") {
      return res
        .status(502)
        .json({ message: "The job went through but failed!" });
    }
  }

  // check if it took too long
  if (!matchResult) {
    return res
      .status(504)
      .json({ message: "Matching took way too long! Try later!" });
  } else {
    console.log(
      `Match finished in ${Date.now() - startTime} ms or ${(Date.now() - startTime) / 1000} seconds`,
    );
  }

  const overall = matchResult.match_scores.overall_match;
  const verdict = overall >= 70 ? "apply" : "readjust";

  res.status(200).json({
    screening: screening,
    match: {
      overall_match: overall,
      match_scores: matchResult.match_scores,
      explanations: matchResult.explanations,
    },
    verdict: verdict,
  });
});

// check if the app is working:
app.listen(port, () => {
  console.log(`App is available on port: ${port}`);
});
