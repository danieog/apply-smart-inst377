// grab things from match.html
const form = document.getElementById("analyze-form");
const button = document.getElementById("analyze-btn");
const main = document.getElementById("main");

// declare chart info
let matchChart = null;
// Helpers
// Adding List (used to show results)
function addList(parent, title, items) {
  const listHeader = document.createElement("h3");
  listHeader.textContent = title;

  parent.appendChild(listHeader);
  const listContent = document.createElement("ul");
  if (Array.isArray(items)) {
    items.forEach((item) => {
      const listLiHeader = document.createElement("li");
      listLiHeader.textContent = item;
      listContent.appendChild(listLiHeader);
    });
  }

  parent.appendChild(listContent);
}

// showResults (fills results section)
function showResults(data) {
  const oldResults = document.getElementById("results");
  if (oldResults) {
    oldResults.remove();
  } 
  const section = document.createElement("section");
  section.setAttribute("id", "results");

  const sectionHeader = document.createElement("h2");
  sectionHeader.textContent = "Results";
  section.appendChild(sectionHeader);

  const overallMatch = document.createElement("p");
  overallMatch.textContent = "Overall Match Score: " + data.match.overall_match;
  section.appendChild(overallMatch);

  const verdict = document.createElement("p");
  verdict.textContent = "Overall Verdict: " + data.verdict;
  section.appendChild(verdict);

  // create the chart
  const chart = document.createElement("canvas");
  chart.setAttribute("id", "myChart");
  section.appendChild(chart);

  const screeningScore = document.createElement("p");
  screeningScore.textContent = "Screening Score: " + data.screening.score;
  section.appendChild(screeningScore);

  const screeningVerdict = document.createElement("p");
  screeningVerdict.textContent = "Screening Verdict: " + data.screening.verdict;
  section.appendChild(screeningVerdict);

  addList(section, "Strengths", data.screening.strengths);
  addList(section, "Gaps", data.screening.gaps);

  // adding a guard so if something is missing nothing breaks
  const explanations = Object.entries(data.match.explanations || {}).map(
    ([key, value]) => `${value}`,
  );
  addList(section, "Explanations", explanations);
  main.appendChild(section);

  // remove overall_match
  const scores = Object.entries(data.match.match_scores || {}).filter(([key]) =>
  key !== "overall_match");
  const labels = scores.map(([key]) =>
  key.split("_").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ")
);
  const values = scores.map(([key, value]) => value);
  if (matchChart) {
    matchChart.destroy();
  } 
  matchChart = new Chart(chart, {
    type: "bar",
    data: {
      labels: labels,
      datasets: [{
        label: "Match sub-scores",
        data: values,
        backgroundColor: ["#880d1e","#dd2d4a", "#590d22", "#c9184a"]
      }],
      options: {
        indexAxis: "y",
        scales: {
          x: {
            min: 0,
            max: 100
          }
        }
      }
    }
  });
  
}

// helper method for populating history
function addRow(parent, item) {
  const row = document.createElement("td");
  row.textContent = item;
  parent.appendChild(row);
}

// get all previous analyses (at least the last twenty ones)
async function loadHistory() {
  const response = await fetch("/api/matches");
  const rows = await response.json();

  // Make the table and check if there's already one open.
  const oldHistory = document.getElementById("history");
  const openBox = oldHistory ? oldHistory.open : false;

  // remove old history
  if (oldHistory) {
    oldHistory.remove();
  }

  const details = document.createElement("details");
  details.setAttribute("id", "history");
  details.open = openBox;

  const historySummary = document.createElement("summary");
  historySummary.textContent = `The ${rows.length} Most Recent Results`;
  details.appendChild(historySummary);

  // cases
  if (!response.ok) {
    const tableResults = document.createElement("p");
    tableResults.textContent = "There was an error loading your results.";
    details.appendChild(tableResults);
  } else if (rows.length === 0) {
    const tableResults = document.createElement("p");
    tableResults.textContent = "No resumes analyzed just yet!";
    details.appendChild(tableResults);
  } else {
    // Define table stuff + add header rows
    const table = document.createElement("table");
    const tableHeadRow = document.createElement("tr");
    const titles = [
      "Job Title",
      "Match Score",
      "Screening Score",
      "Verdict",
      "Date Viewed",
    ];
    titles.forEach((title) => {
      const titleHeader = document.createElement("th");
      titleHeader.textContent = title;
      tableHeadRow.appendChild(titleHeader);
    });
    table.appendChild(tableHeadRow);

    rows.forEach((row) => {
      const jobRow = document.createElement("tr");
      addRow(jobRow, row.job_title);
      addRow(jobRow, row.match_score);
      addRow(jobRow, row.screening_score);
      addRow(jobRow, row.verdict);
      addRow(jobRow, new Date(row.created_at).toLocaleDateString());
      table.appendChild(jobRow);
    });
    details.appendChild(table);
  }
  main.appendChild(details);
}

// automatically upload results to supabase
async function saveResult(input, result) {
  const response = await fetch("/api/matches", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      job_title: input.job_title,
      job_description: input.job_description,
      resume_content: input.resume_content,
      screening_score: result.screening.score,
      match_score: result.match.overall_match,
      verdict: result.verdict,
      results: result,
    }),
  });

  const data = await response.json();
  if (!response.ok) {
    Swal.fire({
      icon: "warning",
      title: "Results are not being saved to the cloud!",
      text: data.message,
    });
    return;
  } else {
    Swal.fire({
      toast: true,
      position: "top-end",
      icon: "success",
      title: "History was made! (and saved)",
      timer: 2000,
      showConfirmButton: false,
    });
  }
}

// when you submit for the form, you're actually able to grab results.
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const jobTitle = document.getElementById("job-title").value.trim();
  const jobDescription = document
    .getElementById("job-description")
    .value.trim();
  const resumeContent = document.getElementById("resume-content").value.trim();

  // check if everything is filled in, if not send a warning using sweetalert2!
  if (!jobTitle || !jobDescription || !resumeContent) {
    Swal.fire({ icon: "warning", title: "Fill in all three fields properly!" });
    return;
  }

  button.disabled = true; // only add more stuff once done listening
  Swal.fire({
    title: "Analyzing your resume...",
    text: "Relax, we're making you smarter! Be patient!",
    allowOutsideClick: false,
    didOpen: () => Swal.showLoading(),
  });
  const response = await fetch("/api/score", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      job_title: jobTitle,
      job_description: jobDescription,
      resume_content: resumeContent,
    }),
  });
  const data = await response.json();
  // check if resume is not okay
  if (!response.ok) {
    Swal.fire({
      icon: "error",
      title: "ALERT! Unable to score your resume!",
      text: data.message,
    });
    return;
  }

  Swal.close();
  showResults(data);
  saveResult(
    {
      job_title: jobTitle,
      job_description: jobDescription,
      resume_content: resumeContent,
    },
    data,
  );
});

loadHistory();
