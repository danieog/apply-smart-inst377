### DEVELOPER MANUAL
___
Welcome to the developer manual for applySMART! Here is everything you would need to start working!

## How to Install applySMART
1. Start by going to [the official GitHub Repo for applySMART](https://github.com/danieog/apply-smart-inst377) and forking the repo. Open the folder that this repo resides in. 

2. Run npm install in the terminal of this repo. It should look similar to 
``` terminal
C:\Users\YourName\WhateverParent(s)FoldersofGitHub\GitHub\apply-smart-inst377> 
```
Once you are inside your folder, paste this command. This is necessary for most of the dependencies for this codebase. 
``` shell
npm install
```

3. Install the Supabase JS client library.
```shell
npm install @supabase/supabase-js
```

4. Copy [the example env](../.env.example)'s contents into your .env file!
Inside the example env file, you can see what each key is supposed to look like. 

## How run applySMART locally
Running it locally is super easy! Just run
```shell
npm start
```
It should be available at [port 3000](http://localhost:3000/)! (Note! This link only works when you've ran npm start correctly!)

To shut it down, simply click "Ctrl" and "C" at the same time. 

## How to run any written tests
The only tests I've made are with [test.http](../test.http)
To run these, 
1. Install [REST Client](https://marketplace.visualstudio.com/items?itemName=humao.rest-client), a VS Code extension made to run API tests much easier. 
2. On top of each test, you should see "Send Request". Click it and test your code!

## APIs used
### GET /api/matches
This is done the moment you land on [match.html](public/match.html). This goes into Supabase, and grabs the twenty most recent matches. It specifically grabs the job title, match score, screening score, and verdict, then orders everything by creation date. 

Once it succeeds, it sends a console log stating the number of matches done. 
### POST /api/matches
This actually adds your job data into the Supabase table. It grabs
* job title
* job description
* resume content
* screening score
* match score
* verdict
* results
Once done, it will check if the title, job description, and resume are empty and if the screening and match scores don't fall between 0 and 100. If this is the case, it will send a 400 error status telling you to add something. 

Then it inserts the data from your latest request into the supabase table. 
### POST /api/score
This API endpoint starts with a sleep function to check how long it's taking to get data from the api end points. It takes in a job title, job description, and resume content into the Resume/CV Job Match Score & Resume Screening APIs to score your resume. If any of the parameters are invalid or empty, it returns a status error of 400!

Then it sends a POST Request, first for Resume Screening. Once this data arrives, it then checks it's valid, saves it's data into an Object, then working on the Resume/CV Job Match Score API. It first sends a post request to match_score_url, which gives a job (and converts the pasted resume contents into a .txt file), before sending another fetch with the job id to get actual match score and other contents. 

## Known Bugs
* Everyone's results are shown at once. This could be fixed by having it delete after each session, only showing for one web user, or even making accounts (a future plan)!
* Sometimes you might get a 429 error, which means there are too many cooks in the kitchen! Just wait!
* You can't see any information about old matches!
## Future Plans
* Giving a Groq Summary of improvements
* Allowing users to upload their resumes, which then would involve extracting the job title and job description
* Creating a sign-in/sign-up page, so that users can see their matches
* Viewing old matches in great detail!