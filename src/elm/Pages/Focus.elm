module Pages.Focus exposing (Control(..), Model, Msg(..), Playback(..), Sound(..), init, subscriptions, update, view)

import Html exposing (Html, button, div, h1, input, label, p, section, small, span, text)
import Html.Attributes as Attr exposing (attribute, class, classList, disabled, for, id, type_, value)
import Html.Events exposing (onCheck, onClick, onInput)
import Json.Decode as Decode
import Json.Encode as Encode
import Ports
import Projects


type Playback
    = Idle String
    | Starting
    | Playing
    | Stopping


type Sound
    = Chords
    | Waves


type alias Model =
    { playback : Playback, sound : Sound, volume : Int, noise : Int, variation : Int, pitch : Int }


type Control
    = Volume
    | Noise
    | Variation
    | Pitch


type Msg
    = Toggle
    | Choose Sound
    | Change Control String
    | Received Decode.Value


init : ( Model, Cmd Msg )
init =
    ( { playback = Idle "Klar til å spille.", sound = Chords, volume = 80, noise = 25, variation = 50, pitch = 0 }, Cmd.none )


command : String -> Model -> Cmd Msg
command action model =
    Ports.send
        (Encode.object
            [ ( "domain", Encode.string "focus" )
            , ( "action", Encode.string action )
            , ( "waves", Encode.bool (model.sound == Waves) )
            , ( "volume", Encode.int model.volume )
            , ( "noise", Encode.int model.noise )
            , ( "variation", Encode.int model.variation )
            , ( "pitch", Encode.int model.pitch )
            ]
        )


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Toggle ->
            case model.playback of
                Idle _ ->
                    ( { model | playback = Starting }, command "start" model )

                Playing ->
                    ( { model | playback = Stopping }, command "stop" model )

                _ ->
                    ( model, Cmd.none )

        Choose sound ->
            let
                next =
                    { model | sound = sound }
            in
            ( next, command "configure" next )

        Change control raw ->
            case String.toInt raw of
                Nothing ->
                    ( model, Cmd.none )

                Just number ->
                    let
                        ( low, high ) =
                            limits control

                        level =
                            clamp low high number

                        next =
                            case control of
                                Volume ->
                                    { model | volume = level }

                                Noise ->
                                    { model | noise = level }

                                Variation ->
                                    { model | variation = level }

                                Pitch ->
                                    { model | pitch = level }
                    in
                    ( next, command "configure" next )

        Received raw ->
            let
                event =
                    Decode.map2 Tuple.pair (Decode.field "domain" Decode.string) (Decode.field "action" Decode.string)

                playback =
                    case ( model.playback, Decode.decodeValue event raw ) of
                        ( Starting, Ok ( "focus", "started" ) ) ->
                            Playing

                        ( Stopping, Ok ( "focus", "stopped" ) ) ->
                            Idle "Lyd stoppet."

                        ( Starting, Ok ( "focus", "unsupported" ) ) ->
                            Idle "Nettleseren støtter ikke Web Audio."

                        ( _, Ok ( "focus", "error" ) ) ->
                            Idle "Kunne ikke spille av lyd. Prøv igjen."

                        _ ->
                            model.playback
            in
            ( { model | playback = playback }, Cmd.none )


subscriptions : Model -> Sub Msg
subscriptions _ =
    Ports.receive Received


limits : Control -> ( Int, Int )
limits control =
    if control == Pitch then
        ( -12, 12 )

    else
        ( 0, 100 )


levelText : Control -> Int -> String
levelText control level =
    if control /= Pitch then
        String.fromInt level ++ " %"

    else if level == 0 then
        "Originalt"

    else
        let
            sign =
                if level > 0 then
                    "+"

                else
                    "−"

            unit =
                if abs level == 1 then
                    " halvtone"

                else
                    " halvtoner"
        in
        sign ++ String.fromInt (abs level) ++ unit


slider : Control -> String -> String -> Int -> Html Msg
slider control inputId title level =
    let
        ( low, high ) =
            limits control

        formatted =
            levelText control level

        position =
            100 * toFloat (level - low) / toFloat (high - low)

        marks =
            if control == Pitch then
                [ "+12", "+6", "0", "−6", "−12" ]

            else
                [ "100", "75", "50", "25", "0" ]
    in
    div [ class "slider" ]
        [ label [ for inputId ] [ text title ]
        , div [ class "fader", attribute "style" ("--level: " ++ String.fromFloat position ++ "%") ]
            [ div [ class "scale", attribute "aria-hidden" "true" ] (List.map (\mark -> span [] [ text mark ]) marks)
            , input
                [ id inputId
                , type_ "range"
                , Attr.min (String.fromInt low)
                , Attr.max (String.fromInt high)
                , value (String.fromInt level)
                , attribute "aria-orientation" "vertical"
                , attribute "aria-valuetext" formatted
                , onInput (Change control)
                ]
                []
            ]
        , span [ class "readout", attribute "aria-hidden" "true" ] [ text formatted ]
        ]


view : Model -> Html Msg
view model =
    let
        project =
            Projects.byId Projects.Focus

        option sound title =
            label []
                [ input [ type_ "radio", Attr.name "sound", Attr.checked (model.sound == sound), onCheck (always (Choose sound)) ] []
                , text title
                ]

        ( description, hint ) =
            case model.sound of
                Chords ->
                    ( project.description, "Mer variasjon gir hyppigere akkordskifter og tydeligere lyse toner." )

                Waves ->
                    ( "Dype toner glir inn og ut mens bruset skyller fra side til side."
                    , "Bakgrunnsstøy styrer bølgebruset. Mer variasjon gir raskere bølger og større endringer i klangen."
                    )

        playing =
            model.playback == Playing || model.playback == Stopping

        status =
            case model.playback of
                Idle message ->
                    message

                Starting ->
                    "Starter …"

                Playing ->
                    "Spiller."

                Stopping ->
                    "Stopper …"
    in
    section [ classList [ ( "focus-page terminal-panel", True ), ( "playing", playing ) ] ]
        [ div [ class "player" ]
            [ p [ class "prompt" ] [ text "$ ./fokuslyd --lokalt" ]
            , h1 [] [ text project.title ]
            , div [ class "sounds", attribute "role" "radiogroup", attribute "aria-label" "Lydbilde" ]
                [ option Chords "Akkorder", option Waves "Bølger" ]
            , p [ class "description" ] [ text description ]
            , div [ class "playback" ]
                [ button [ type_ "button", onClick Toggle, disabled (model.playback == Starting || model.playback == Stopping) ]
                    [ text
                        (if playing then
                            "Stopp lyd"

                         else
                            "Start lyd"
                        )
                    ]
                , span [ attribute "role" "status" ] [ text status ]
                ]
            ]
        , div [ class "settings", attribute "role" "group", attribute "aria-label" "Miksebord" ]
            [ slider Volume "focus-volume" "Volum" model.volume
            , slider Noise "focus-noise" "Bakgrunnsstøy" model.noise
            , slider Variation "focus-variation" "Variasjon" model.variation
            , slider Pitch "focus-pitch" "Toneleie" model.pitch
            ]
        , small [] [ text hint ]
        ]
