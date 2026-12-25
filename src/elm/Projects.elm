module Projects exposing (Category(..), Id(..), Project, Status(..), all, byId, categoryLabel, fromSlug, href, newestFirst, onward, slug, surpriseCandidates)


type Id
    = Illusion
    | Marble
    | Robot
    | Falling
    | Flow
    | Focus
    | Nato
    | Prompt
    | Diff
    | Screen
    | Morse
    | NearMiss
    | Multiplication


type Category
    = Play
    | Art
    | Tools


type Status
    = Active
    | UnderConstruction


type alias Project =
    { id : Id
    , addedAt : String
    , category : Category
    , hook : String
    , interaction : String
    , title : String
    , description : String
    , tags : List String
    , status : Status
    }



-- First working version on main (Oslo time), or the date added for unpublished projects.


all : List Project
all =
    [ { id = NearMiss
      , addedAt = "2026-10-04T17:50:24"
      , category = Play
      , hook = "Bom så vidt du kan."
      , interaction = "Ett trykk · presisjon"
      , title = "bom≠feil"
      , description = "Skyt forbi. Jo nærmere du bommer, desto mer får du. Treffer du, er runden over."
      , tags = [ "spill", "presisjon", "ett trykk" ]
      , status = Active
      }
    , { id = Multiplication
      , addedAt = "2026-12-25"
      , category = Play
      , hook = "Velg. Regn. Prøv igjen."
      , interaction = "Tastatur · berøring"
      , title = "gangetabellen"
      , description = "Øv på gangetabellen fra 1 til 10 med tilfeldige oppgaver og direkte tilbakemelding."
      , tags = [ "matematikk", "læring", "spill" ]
      , status = Active
      }
    , { id = Illusion
      , addedAt = "2026-10-04T13:01:07"
      , category = Art
      , hook = "Ser ulikt ut. Er helt likt."
      , interaction = "Se · dra · avslør"
      , title = "lik≠lik"
      , description = "Tre optiske illusjoner du kan undersøke ved å fjerne omgivelsene."
      , tags = [ "illusjon", "persepsjon", "interaksjon" ]
      , status = Active
      }
    , { id = Marble
      , addedAt = "2026-11-18T20:16:52"
      , category = Play
      , hook = "Tre biter. Bare slipp kula."
      , interaction = "Trykk · bytt · 3D"
      , title = "kule≠bane"
      , description = "En ferdig kulebane med skinnende skinner. Bytt svinger, spiraler og hopp med ett trykk."
      , tags = [ "three.js", "3d", "kulebane" ]
      , status = Active
      }
    , { id = Robot
      , addedAt = "2026-05-21T08:29:38"
      , category = Play
      , hook = "To hjul. Din kontroll."
      , interaction = "Tastatur · 3D"
      , title = "robot≠tohjul"
      , description = "En to-hjuls robot som kjører rundt i en liten 3D-verden med tastaturstyring."
      , tags = [ "three.js", "3d", "robot" ]
      , status = Active
      }
    , { id = Falling
      , addedAt = "2026-05-18T21:59:52"
      , category = Play
      , hook = "Hva om hele siden ga etter?"
      , interaction = "Trykk · kaos"
      , title = "fall≠ned"
      , description = "Se alle elementer falle ned og lande i en haug på bunnen."
      , tags = [ "animasjon", "css", "eksperiment" ]
      , status = Active
      }
    , { id = Flow
      , addedAt = "2026-05-18T20:33:41"
      , category = Art
      , hook = "Et lite dytt. Et helt nytt mønster."
      , interaction = "Peker / berøring"
      , title = "flyt≠felt"
      , description = "Et abstrakt, bevegelig bilde generert av et flow field på canvas."
      , tags = [ "canvas", "generativ", "animasjon" ]
      , status = Active
      }
    , { id = Focus
      , addedAt = "2026-12-15"
      , category = Art
      , hook = "Et rolig lydlandskap som aldri spiller helt likt."
      , interaction = "Lytt · juster volum"
      , title = "fokus≠lyd"
      , description = "Myke akkorder, et lavt sus og enkelte lyse toner. Lydbildet endrer seg mens du lytter."
      , tags = [ "lyd", "generativ", "fokus" ]
      , status = Active
      }
    , { id = Nato
      , addedAt = "2026-06-02T21:19:35"
      , category = Play
      , hook = "Hør ordet. Finn bokstaven."
      , interaction = "Lyd · tastatur"
      , title = "fonetisk≠spill"
      , description = "Øv deg på det fonetiske alfabetet ved å høre ord og skriv riktige bokstaver."
      , tags = [ "språk", "spill", "speech" ]
      , status = Active
      }
    , { id = Prompt
      , addedAt = "2026-05-18T19:25:19"
      , category = Tools
      , hook = "Et laboratorium under bygging."
      , interaction = "Kommer snart"
      , title = "prompt≠lab"
      , description = "Eksperimenter med AI-prompts og se hva som skjer."
      , tags = [ "ai", "llm", "prompting" ]
      , status = UnderConstruction
      }
    , { id = Diff
      , addedAt = "2026-05-18T20:45:09"
      , category = Tools
      , hook = "Finn det som ikke er likt."
      , interaction = "Lim inn · sammenlign"
      , title = "tekst≠diff"
      , description = "Sammenlign to tekster og finn forskjellene."
      , tags = [ "verktøy", "tekst" ]
      , status = Active
      }
    , { id = Screen
      , addedAt = "2026-05-21T08:34:36"
      , category = Tools
      , hook = "Se hva nettleseren kan dele."
      , interaction = "Skjerm · lokal visning"
      , title = "skjerm≠deling"
      , description = "Test skjermdeling direkte i nettleseren med getDisplayMedia."
      , tags = [ "webrtc", "media", "eksperiment" ]
      , status = Active
      }
    , { id = Morse
      , addedAt = "2026-08-13T14:09:48"
      , category = Play
      , hook = "Prikk. Strek. Knekk koden."
      , interaction = "Lyd · berøring / tastatur"
      , title = "morse≠kode"
      , description = "Øv deg på å sende og motta morsekode med lyd, lys og tommelen."
      , tags = [ "spill", "morse", "lyd" ]
      , status = Active
      }
    ]


newestFirst : List Project
newestFirst =
    List.sortBy .addedAt all |> List.reverse


slug : Id -> String
slug id =
    case id of
        NearMiss ->
            "bom-feil"

        Multiplication ->
            "gangetabellen"

        Illusion ->
            "lik-lik"

        Marble ->
            "kule-bane"

        Robot ->
            "robot-tohjul"

        Falling ->
            "fall-haug"

        Flow ->
            "flyt-felt"

        Focus ->
            "fokuslyd"

        Nato ->
            "fonetisk-alfabet"

        Prompt ->
            "prompt-lab"

        Diff ->
            "diff-tool"

        Screen ->
            "skjermdeling-lab"

        Morse ->
            "morsekode"


fromSlug : String -> Maybe Id
fromSlug value =
    all |> List.filter (\project -> slug project.id == value) |> List.head |> Maybe.map .id


byId : Id -> Project
byId id =
    all |> List.filter (\project -> project.id == id) |> List.head |> Maybe.withDefault { id = Prompt, addedAt = "", category = Tools, hook = "", interaction = "", title = "prompt≠lab", description = "", tags = [], status = UnderConstruction }


href : Id -> String
href id =
    "/projects/" ++ slug id


categoryLabel : Category -> String
categoryLabel category =
    case category of
        Play ->
            "Lek og lær"

        Art ->
            "Generativ kunst"

        Tools ->
            "Små verktøy"


surpriseCandidates : Maybe Id -> List Project
surpriseCandidates excluded =
    List.filter (\project -> project.status == Active && Just project.id /= excluded) all


onward : Id -> ( Maybe Project, Maybe Project )
onward id =
    let
        current =
            byId id

        candidates =
            surpriseCandidates (Just id)

        related =
            List.filter (\project -> project.category == current.category) candidates |> List.head

        different =
            List.filter (\project -> project.category /= current.category) candidates |> List.head
    in
    ( related, different )
